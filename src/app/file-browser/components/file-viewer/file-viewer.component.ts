import {
	Component,
	OnInit,
	OnDestroy,
	ElementRef,
	Inject,
	HostListener,
	Optional,
	DOCUMENT,
} from '@angular/core';

import { Router, ActivatedRoute } from '@angular/router';
import { Key } from 'ts-key-enum';
import Hammer from 'hammerjs';
import { gsap } from 'gsap';
import { filter, findIndex } from 'lodash';
import { RecordVO, ItemVO, TagVOData, AccessRole } from '@root/app/models';
import { AccountService } from '@shared/services/account/account.service';
import { DataService } from '@shared/services/data/data.service';
import { EditService } from '@core/services/edit/edit.service';
import { DataStatus } from '@models/data-status.enum';
import { DomSanitizer } from '@angular/platform-browser';
import { PublicProfileService } from '@public/services/public-profile/public-profile.service';
import type { KeysOfType } from '@shared/utilities/keysoftype';
import { Subscription } from 'rxjs';
import { SearchService } from '@search/services/search.service';
import { ZoomingImageViewerComponent } from '@shared/components/zooming-image-viewer/zooming-image-viewer.component';
import { GetAccessFile, GetOriginalFile } from '@models/get-access-file';
import {
	hasDocumentFile,
	isAudioRecord,
	isImageRecord,
	isVideoRecord,
	isWebArchiveRecord,
} from '@models/record-media-type';
import {
	RecordPreviewState,
	getOriginalFileExtension,
} from '@models/record-preview-state';
import { RecordConversionService } from '@shared/services/record-conversion/record-conversion.service';
import { ShareLinksService } from '@root/app/share-links/services/share-links.service';
import { ApiService } from '@shared/services/api/api.service';
import { environment } from '@root/environments/environment';
import {
	DateTimeModel,
	EdtfService,
} from '@shared/services/edtf-service/edtf.service';
import { MessageService } from '@shared/services/message/message.service';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import { TagsService } from '../../../core/services/tags/tags.service';
import { EditDateTimeModalService } from '../edit-date-time-modal/edit-date-time-modal.service';

const PREPARING_RECORD_REFRESH_INTERVAL = 10000;

@Component({
	selector: 'pr-file-viewer',
	templateUrl: './file-viewer.component.html',
	styleUrls: ['./file-viewer.component.scss'],
	providers: [SearchService],
	standalone: false,
})
export class FileViewerComponent implements OnInit, OnDestroy {
	// Record
	public currentRecord: RecordVO;
	public prevRecord: RecordVO;
	public nextRecord: RecordVO;
	public records: RecordVO[];
	public currentIndex: number;
	public isZoomableImage = false;
	public isVideo = false;
	public isAudio = false;
	public isDocument = false;
	public isWebArchive = false;
	public previewState = RecordPreviewState.Ready;
	public originalFileExtension: string | undefined;
	public readonly previewStates = RecordPreviewState;
	public showThumbnail = true;
	public isPublicArchive: boolean = false;
	public allowDownloads: boolean = false;
	public keywords: TagVOData[];
	public customMetadata: TagVOData[];

	public documentUrl = null;
	public replayUrl = null;

	public canEdit: boolean;

	public showEdtfDatePicker = false;

	public editingDate: boolean = false;

	public displayTimeObject: DateTimeModel | null = null;

	// Swiping
	private touchElement: HTMLElement;
	private thumbElement: HTMLElement;
	private bodyScroll: number;
	private hammer: HammerManager;
	private disableSwipes: boolean;
	private fullscreen: boolean;
	private velocityThreshold = 0.2;
	private screenWidth: number;
	private offscreenThreshold: number;
	private loadingRecord = false;
	private allTags: TagVOData[];

	// UI
	public useMinimalView = false;
	private bodyScrollTop: number;
	private itemTagsSubscription: Subscription;
	private tagsSubscription: Subscription;
	private dateModalSubscription?: Subscription;
	private isUnlistedShare = true;
	private isClosed = false;
	private preparingRecordRefreshTimeout: ReturnType<typeof setTimeout>;

	constructor(
		private router: Router,
		private route: ActivatedRoute,
		private element: ElementRef,
		private dataService: DataService,
		private message: MessageService,
		@Inject(DOCUMENT) private document: any,
		public sanitizer: DomSanitizer,
		private accountService: AccountService,
		private editService: EditService,
		private tagsService: TagsService,
		@Optional() publicProfile: PublicProfileService,
		private shareLinksService: ShareLinksService,
		private api: ApiService,
		private feature: FeatureFlagService,
		private edtfService: EdtfService,
		private editDateTimeModalService: EditDateTimeModalService,
		private recordConversion: RecordConversionService,
	) {
		// store current scroll position in file list
		this.bodyScrollTop = window.scrollY;

		this.showEdtfDatePicker = this.feature.isEnabled('edtf-date');

		const resolvedRecord = route.snapshot.data.currentRecord;
		this.allTags = tagsService.getTags();

		if (route.snapshot.data.singleFile) {
			this.currentRecord = resolvedRecord;
			this.records = [this.currentRecord];
			this.currentIndex = 0;
		} else {
			this.setRecordsToPreview(resolvedRecord);
		}

		if (route.snapshot.data?.isPublicArchive) {
			this.isPublicArchive = route.snapshot.data.isPublicArchive;
		}

		if (publicProfile) {
			publicProfile.archive$()?.subscribe((archive) => {
				this.allowDownloads = !!archive?.allowPublicDownload;
			});
		}

		this.itemTagsSubscription = this.tagsService
			.getItemTags$()
			?.subscribe((tags) => {
				this.customMetadata = tags?.filter((tag) =>
					tag.type.includes('type.tag.metadata'),
				);
				this.keywords = tags?.filter(
					(tag) =>
						!tag.type.includes('type.tag.metadata') &&
						this.allTags?.find((generalTag) => generalTag?.name === tag?.name),
				);
			});

		this.tagsSubscription = this.tagsService.getTags$()?.subscribe((tags) => {
			this.allTags = tags;
		});
	}

	async ngOnInit() {
		this.isUnlistedShare = await this.shareLinksService.isUnlistedShare();

		this.canEdit = this.isUnlistedShare
			? false
			: this.accountService.checkMinimumAccess(
					this.currentRecord.accessRole,
					AccessRole.Editor,
				) && !this.route.snapshot.data?.isPublicArchive;

		if (this.isUnlistedShare) {
			const response = await this.api.record.get(
				[this.currentRecord],
				this.shareLinksService.currentShareToken,
			);
			this.setRecordsToPreview(response.getRecordVO());
		}

		this.initRecord();

		// disable scrolling file list in background
		this.document.body.style.setProperty('overflow', 'hidden');

		// bind hammer events to thumbnail area
		this.touchElement =
			this.element.nativeElement.querySelector('.thumb-target');
		this.hammer = new Hammer(this.touchElement);
		this.hammer.on('pan', (evt: HammerInput) => {
			this.handlePanEvent(evt);
		});
		// this.hammer.on('tap', (evt: HammerInput) => {
		//   this.useMinimalView = !this.useMinimalView;
		// });

		this.screenWidth = this.touchElement.clientWidth;
		this.offscreenThreshold = this.screenWidth / 2;
	}

	ngOnDestroy() {
		this.isClosed = true;
		clearTimeout(this.preparingRecordRefreshTimeout);
		// re-enable scrolling and return to initial scroll position
		this.document.body.style.setProperty('overflow', '');
		setTimeout(() => {
			window.scrollTo(0, this.bodyScrollTop);
		});
		this.itemTagsSubscription.unsubscribe();
		this.tagsSubscription.unsubscribe();
		this.dateModalSubscription?.unsubscribe();
	}

	private setRecordsToPreview(resolvedRecord: RecordVO) {
		const currentFolderChildren =
			this.dataService?.ephemeralFolder?.ChildItemVOs ||
			this.dataService.currentFolder.ChildItemVOs;

		this.records = filter(currentFolderChildren, 'isRecord') as RecordVO[];
		this.currentIndex = findIndex(this.records, {
			folder_linkId: resolvedRecord.folder_linkId,
		});
		this.currentRecord = this.records[this.currentIndex];
		if (resolvedRecord !== this.currentRecord) {
			this.currentRecord.update(resolvedRecord);
		}

		this.loadQueuedItems();
	}

	@HostListener('window:resize', [])
	onViewportResize() {
		this.screenWidth = this.touchElement.clientWidth;
		this.offscreenThreshold = this.screenWidth / 2;
	}

	// Keyboard
	@HostListener('document:keydown', ['$event'])
	onKeyDown(event) {
		if (!this.fullscreen) {
			switch (event.key) {
				case Key.ArrowLeft:
					this.incrementCurrentRecord(true);
					break;
				case Key.ArrowRight:
					this.incrementCurrentRecord();
					break;
			}
		}
	}

	initRecord() {
		this.isAudio = isAudioRecord(this.currentRecord);
		this.isVideo = isVideoRecord(this.currentRecord);
		this.isZoomableImage =
			isImageRecord(this.currentRecord) &&
			this.currentRecord.FileVOs?.length &&
			typeof ZoomingImageViewerComponent.chooseFullSizeImage(
				this.currentRecord,
			) !== 'undefined';
		this.isDocument = hasDocumentFile(this.currentRecord);
		this.isWebArchive = isWebArchiveRecord(this.currentRecord);
		this.originalFileExtension = getOriginalFileExtension(this.currentRecord);
		this.documentUrl = this.getDocumentUrl();
		this.replayUrl = this.getReplayUrl();
		this.setCurrentTags();
		this.updateDisplayTimeObject();
		this.updatePreviewState();
	}

	public get canDownload(): boolean {
		return !this.isPublicArchive || this.allowDownloads;
	}

	public get canRetryConversion(): boolean {
		return !this.isPublicArchive && !this.isInSharePreview;
	}

	public async retryConversion(): Promise<void> {
		const recordToReprocess = this.currentRecord;
		const reprocessRequest =
			this.recordConversion.requestReprocess(recordToReprocess);
		this.updatePreviewState();
		await reprocessRequest;
		if (recordToReprocess === this.currentRecord) {
			this.updatePreviewState();
		}
	}

	private get isInSharePreview(): boolean {
		return !!this.route.snapshot.data?.sharePreviewView;
	}

	private updatePreviewState(): void {
		this.previewState = this.recordConversion.getPreviewState(
			this.currentRecord,
		);
		this.schedulePreparingRecordRefresh();
	}

	private schedulePreparingRecordRefresh(): void {
		clearTimeout(this.preparingRecordRefreshTimeout);
		if (this.isClosed || this.previewState !== RecordPreviewState.Preparing) {
			return;
		}
		const recordBeingPrepared = this.currentRecord;
		this.preparingRecordRefreshTimeout = setTimeout(() => {
			void this.refreshPreparingRecord(recordBeingPrepared);
		}, PREPARING_RECORD_REFRESH_INTERVAL);
	}

	private async refreshPreparingRecord(
		recordBeingPrepared: RecordVO,
	): Promise<void> {
		const shareToken = this.isUnlistedShare
			? this.shareLinksService.currentShareToken
			: null;
		const refreshedRecord = await this.api.record
			.get([recordBeingPrepared], shareToken)
			.then((response) => response.getRecordVO())
			.catch(() => undefined);
		if (refreshedRecord) {
			recordBeingPrepared.update(refreshedRecord);
		}
		if (!this.isClosed && recordBeingPrepared === this.currentRecord) {
			this.initRecord();
		}
	}

	toggleSwipe(value: boolean) {
		this.disableSwipes = value;
	}

	toggleFullscreen(value: boolean) {
		this.fullscreen = value;
	}

	getDocumentUrl() {
		if (!this.isDocument) {
			return false;
		}

		const original = GetOriginalFile(this.currentRecord);
		const access = GetAccessFile(this.currentRecord);

		let url;

		if (original?.type.includes('pdf') || original?.type.includes('txt')) {
			url = original?.fileURL;
		} else if (access) {
			url = access?.fileURL;
		}

		if (!url) {
			return false;
		}
		return this.sanitizer.bypassSecurityTrustResourceUrl(url);
	}

	getReplayUrl() {
		if (!this.isWebArchive) {
			return null;
		}

		const originalFileUrl = GetOriginalFile(this.currentRecord)?.fileURL;

		if (!originalFileUrl) {
			return null;
		}

		const url = `${environment.replayBaseUrl}/?source=${encodeURIComponent(originalFileUrl)}&embed=replay-with-info`;
		return this.sanitizer.bypassSecurityTrustResourceUrl(url);
	}

	isQueued(indexToCheck: number) {
		return (
			indexToCheck >= this.currentIndex - 1 &&
			indexToCheck <= this.currentIndex + 1
		);
	}

	handlePanEvent(evt: HammerInput) {
		if (this.disableSwipes) {
			return;
		}

		const queuedThumbs = document.querySelectorAll('.thumb-wrapper.queue');

		const previous = evt.deltaX > 0;
		const next = evt.deltaX < 0;
		const canNavigate =
			(previous && this.records[this.currentIndex - 1]) ||
			(next && this.records[this.currentIndex + 1]);
		const fastEnough = Math.abs(evt.velocityX) > this.velocityThreshold;
		const farEnough = Math.abs(evt.deltaX) > this.offscreenThreshold;

		if (!evt.isFinal) {
			// follow pointer for panning
			gsap.set(queuedThumbs, {
				x: (index, target) => evt.deltaX + getOrder(target) * this.screenWidth,
			});
		} else if (!(fastEnough || farEnough) || !canNavigate) {
			// reset to center, not fast enough or far enough
			gsap.to(queuedThumbs, {
				duration: 0.5,
				x: (index, target) => getOrder(target) * this.screenWidth,
				ease: 'Power4.easeOut',
			} as any);
		} else {
			// send offscreen to left or right, depending on direction
			let offset = 1;
			if (evt.deltaX < 0) {
				offset = -1;
			}
			this.disableSwipes = true;
			gsap.to(queuedThumbs, {
				duration: 0.5,
				x: (index, target) => (getOrder(target) + offset) * this.screenWidth,
				ease: 'Power4.easeOut',
				onComplete: () => {
					this.incrementCurrentRecord(previous);
				},
			} as any);
		}

		function getOrder(elem: HTMLElement) {
			if (elem.classList.contains('prev')) {
				return -1;
			}
			if (elem.classList.contains('next')) {
				return 1;
			} else {
				return 0;
			}
		}
	}

	incrementCurrentRecord(previous = false) {
		if (this.loadingRecord) {
			return;
		}

		let targetIndex = this.currentIndex;
		if (previous) {
			targetIndex -= 1;
		} else {
			targetIndex += 1;
		}

		if (!this.records[targetIndex]) {
			return;
		}

		this.loadingRecord = true;

		// update current record and fetch surrounding items
		const targetRecord = this.records[targetIndex];

		this.currentIndex = targetIndex;
		this.currentRecord = targetRecord;

		this.initRecord();

		this.disableSwipes = false;
		this.loadQueuedItems();

		if (targetRecord.archiveNbr) {
			this.navigateToCurrentRecord();
		} else if (targetRecord.isFetching) {
			targetRecord.fetched.then(() => {
				this.navigateToCurrentRecord();
			});
		} else {
			this.dataService.fetchLeanItems([targetRecord]).then(() => {
				this.navigateToCurrentRecord();
			});
		}
	}

	navigateToCurrentRecord() {
		this.router.navigate(['../', this.currentRecord.archiveNbr], {
			relativeTo: this.route,
		});
		this.loadingRecord = false;
	}

	loadQueuedItems() {
		const surroundingCount = 5;
		const start = Math.max(this.currentIndex - surroundingCount, 0);
		const end = Math.min(
			this.currentIndex + surroundingCount + 1,
			this.records.length,
		);
		const itemsToFetch = this.records
			.slice(start, end)
			.filter((item: RecordVO) => item.dataStatus < DataStatus.Full);
		if (itemsToFetch.length) {
			this.dataService.fetchFullItems(itemsToFetch);
		}
	}

	close() {
		if (this.isUnlistedShare) {
			this.router.navigate([
				`/share/${this.shareLinksService.currentShareToken}`,
			]);
		} else {
			this.router.navigate(['.'], { relativeTo: this.route.parent });
		}
	}

	private updateDisplayTimeObject(): void {
		if (!this.showEdtfDatePicker) {
			return;
		}
		const { displayTime, timezone } = this.edtfService.getItemDisplayTime(
			this.currentRecord,
		);
		try {
			this.displayTimeObject = this.edtfService.withTimezone(
				displayTime ? this.edtfService.toDateTimeModel(displayTime) : null,
				timezone,
			);
		} catch (err) {
			this.displayTimeObject = null;
			this.message.showError({ message: err?.message });
		}
	}

	public async onDateSaved(result: DateTimeModel): Promise<void> {
		await this.saveDisplayTime(result);
	}

	public async onDateMoreOptions(modalData: DateTimeModel): Promise<void> {
		const dialogRef = this.editDateTimeModalService.open(modalData);

		this.dateModalSubscription = dialogRef.closed.subscribe(async (result) => {
			if (result) {
				await this.saveDisplayTime(result);
			}
		});
	}

	private async saveDisplayTime(result: DateTimeModel): Promise<void> {
		try {
			const edtfDate = this.edtfService.toEdtfDate(result);
			const newDisplayTime = edtfDate === '' ? null : edtfDate;
			await this.editService.saveItemVoProperties(
				this.currentRecord as ItemVO,
				{
					displayTime: newDisplayTime,
					timezone: this.edtfService.getPersistableTimezoneId(result),
				},
				['displayTime'],
			);
		} catch (err) {
			this.message.showError({ message: err?.message });
		} finally {
			// Recompute so the picker re-syncs to the stored value, whether the
			// save came from the inline picker or the modal, and on failure too.
			this.updateDisplayTimeObject();
		}
	}

	public onDateToggle(active: boolean): void {
		this.editingDate = active;
	}

	public async onFinishEditing(
		property: KeysOfType<ItemVO, string>,
		value: string,
	): Promise<void> {
		await this.editService.saveItemVoProperty(
			this.currentRecord as ItemVO,
			property,
			value,
		);
	}

	public onLocationClick(): void {
		if (this.canEdit) {
			this.editService.openLocationDialog(this.currentRecord as ItemVO);
		}
	}

	public onTagsClick(type: string): void {
		if (this.canEdit) {
			this.editService.openTagsDialog(this.currentRecord as ItemVO, type);
		}
	}

	public onDownloadClick(): void {
		this.dataService.downloadFile(this.currentRecord);
	}

	private setCurrentTags(): void {
		this.keywords = this.currentRecord.TagVOs.filter(
			(tag) =>
				!tag.type.includes('type.tag.metadata') &&
				this.allTags?.find((generalTag) => generalTag?.name === tag?.name),
		);
		this.customMetadata = this.currentRecord.TagVOs.filter((tag) =>
			tag.type.includes('type.tag.metadata'),
		);
	}
}
