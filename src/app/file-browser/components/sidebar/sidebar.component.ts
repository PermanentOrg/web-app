import { RecordVO } from '@root/app/models';
import { Component, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { DataService } from '@shared/services/data/data.service';
import {
	HasSubscriptions,
	unsubscribeAll,
} from '@shared/utilities/hasSubscriptions';
import { Subscription } from 'rxjs';
import { some } from 'lodash';
import { ItemVO, FolderVO, ArchiveVO, AccessRole } from '@models';
import { DataStatus } from '@models/data-status.enum';
import { getOriginalFileExtension } from '@models/record-preview-state';
import { FileFormat, getFileFormatLabel } from '@models/file-vo';
import { EditService } from '@core/services/edit/edit.service';
import { Coordinates } from '@shared/utilities/coordinates';
import { PlaceSuggestion } from '@shared/services/google-places/google-places.service';
import { AccountService } from '@shared/services/account/account.service';

import type { KeysOfType } from '@shared/utilities/keysoftype';
import {
	DateTimeModel,
	EdtfService,
} from '@shared/services/edtf-service/edtf.service';
import { MessageService } from '@shared/services/message/message.service';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import { EditDateTimeModalService } from '../edit-date-time-modal/edit-date-time-modal.service';

type SidebarTab = 'info' | 'details' | 'sharing' | 'views';

interface CoordinatesSuggestion {
	item: ItemVO;
	coordinates: Coordinates;
}

@Component({
	selector: 'pr-sidebar',
	templateUrl: './sidebar.component.html',
	styleUrls: ['./sidebar.component.scss'],
	standalone: false,
})
export class SidebarComponent implements OnDestroy, HasSubscriptions {
	currentTab: SidebarTab = 'info';
	selectedItem: ItemVO = this.dataService.currentFolder;
	selectedItems: ItemVO[];

	subscriptions: Subscription[] = [];

	isLoading = false;
	isRootFolder = false;
	isPublicItem = false;
	isRecord = false;

	currentArchive: ArchiveVO;

	canEdit: boolean;
	canShare: boolean;
	canUseViews: boolean;

	originalFileExtension: string = '';
	readonly originalFormatLabel = getFileFormatLabel(FileFormat.Original);

	showEdtfDatePicker: boolean;
	showUncertainLocations: boolean;
	coordinatesSuggestion: CoordinatesSuggestion | null = null;

	displayTimeObject: DateTimeModel | null = null;

	private updateDisplayTimeObject(): void {
		if (!this.showEdtfDatePicker) {
			return;
		}
		const { displayTime, timezone } = this.edtfService.getItemDisplayTime(
			this.selectedItem,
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

	get displayTime(): string {
		return this.parseEdtfInterval('start');
	}

	get displayEndTime(): string {
		return this.parseEdtfInterval('end');
	}

	private parseEdtfInterval(part: 'start' | 'end'): string {
		const item = this.selectedItem;
		if (!item) {
			return '';
		}

		const displayTimeValue = item.displayTime;
		if (!displayTimeValue) {
			return part === 'start' ? item.displayDT || '' : item.displayEndDT || '';
		}

		if (displayTimeValue.includes('/')) {
			const parts = displayTimeValue.split('/');
			return part === 'start' ? parts[0] : parts[1] || '';
		}

		return part === 'start' ? displayTimeValue : '';
	}

	constructor(
		private dataService: DataService,
		private editService: EditService,
		private edtfService: EdtfService,
		private message: MessageService,
		private accountService: AccountService,
		private editDateTimeModalService: EditDateTimeModalService,
		private cdr: ChangeDetectorRef,
		private feature: FeatureFlagService,
	) {
		this.currentArchive = this.accountService.getArchive();
		this.showEdtfDatePicker = this.feature.isEnabled('edtf-date');
		this.showUncertainLocations = this.feature.isEnabled('uncertain-locations');

		this.subscriptions.push(
			this.dataService.selectedItems$().subscribe(async (selectedItems) => {
				if (!selectedItems.size) {
					this.selectedItem = this.dataService.currentFolder;
					this.selectedItems = null;
				} else if (selectedItems.size === 1) {
					this.selectedItem = Array.from(selectedItems.keys())[0];
					this.selectedItems = null;
				} else {
					this.selectedItem = null;
					this.selectedItems = Array.from(selectedItems.keys());
				}

				this.dropCoordinatesSuggestionOfAnotherItem();

				this.isRootFolder = this.selectedItem?.type?.includes('root');
				this.isPublicItem =
					this.selectedItem?.type?.includes('public') ||
					this.selectedItem?.folder_linkType?.includes('public');

				this.checkPermissions();

				this.canUseViews =
					!this.isRootFolder &&
					this.isPublicItem &&
					this.selectedItem &&
					this.selectedItem.isFolder;

				if (this.isRootFolder) {
					this.setCurrentTab('info');
				}

				if (!this.canUseViews && this.currentTab === 'views') {
					this.setCurrentTab('info');
				}

				if (this.selectedItem !== this.dataService.currentFolder) {
					const items = this.selectedItems || [this.selectedItem];
					this.isLoading = some(items, (i) => i.dataStatus < DataStatus.Full);
					if (this.isLoading) {
						await this.dataService.fetchFullItems(items);
						this.isLoading = false;
					}
				} else if (
					// Synthetic root folders (e.g. the Shares workspace) have no
					// folderId, so there is nothing to fetch for them.
					this.selectedItem?.isFolder &&
					this.selectedItem.folderId &&
					!this.selectedItem.displayTime
				) {
					await this.dataService.fetchFullItems([this.selectedItem]);
				}

				if (
					this.selectedItem instanceof RecordVO &&
					this.selectedItem.FileVOs &&
					this.selectedItem.FileVOs[0]
				) {
					this.originalFileExtension = getOriginalFileExtension(
						this.selectedItem,
					);
				} else {
					this.originalFileExtension = '';
					this.isRecord = !this.selectedItem.isFolder;
				}

				this.updateDisplayTimeObject();

				this.cdr.markForCheck();
			}),
		);
	}

	ngOnDestroy() {
		unsubscribeAll(this.subscriptions);
	}

	checkPermissions() {
		const items = this.selectedItems || [this.selectedItem];
		const viewOnly = some(
			items,
			(i) =>
				i.accessRole === 'access.role.viewer' ||
				i.accessRole === 'access.role.contributor',
		);

		this.canEdit =
			!viewOnly &&
			this.accountService.checkMinimumArchiveAccess(AccessRole.Editor);

		if (items.length === 1) {
			this.canShare =
				!this.isPublicItem &&
				!this.isRootFolder &&
				this.accountService.canShareItem(this.selectedItem.accessRole);
		} else {
			this.canShare = false;
		}
	}

	setCurrentTab(tab: SidebarTab) {
		if (tab === 'sharing' && (this.isRootFolder || this.isPublicItem)) {
			return;
		}

		if (tab === 'views' && !this.canUseViews) {
			return;
		}

		this.currentTab = tab;
	}

	async onDateEditing(datePart: 'start' | 'end', value: string) {
		const item = this.selectedItem;
		if (!item) return;

		const startDate =
			datePart === 'start' ? value : this.parseEdtfInterval('start');
		const endDate = datePart === 'end' ? value : this.parseEdtfInterval('end');
		let displayTime: string;
		if (!startDate) {
			displayTime = null;
		} else if (endDate) {
			displayTime = `${startDate}/${endDate}`;
		} else {
			displayTime = startDate;
		}
		this.editService.saveItemVoProperty(
			item,
			'displayTime' as KeysOfType<ItemVO, string>,
			displayTime,
		);
		this.cdr.detectChanges();
	}

	async onFinishEditing(property: KeysOfType<ItemVO, String>, value: string) {
		await this.editService.saveItemVoProperty(
			this.selectedItem,
			property,
			value,
		);
		this.cdr.markForCheck();
	}

	async onDateSaved(result: DateTimeModel) {
		await this.saveDisplayTime(result);
	}

	async onDateMoreOptions(modalData: DateTimeModel): Promise<void> {
		const dialogRef = this.editDateTimeModalService.open(modalData);

		this.subscriptions.push(
			dialogRef.closed.subscribe(async (result) => {
				if (result) {
					await this.saveDisplayTime(result);
				}
			}),
		);
	}

	private async saveDisplayTime(result: DateTimeModel): Promise<void> {
		try {
			const edtfDate = this.edtfService.toEdtfDate(result);
			const newDisplayTime = edtfDate === '' ? null : edtfDate;
			await this.editService.saveItemVoProperties(
				this.selectedItem,
				{
					displayTime: newDisplayTime,
					timezone: this.edtfService.getPersistableTimezoneId(result),
				},
				['displayTime'],
			);
			this.cdr.markForCheck();
		} catch (err) {
			this.message.showError({ message: err?.message });
		} finally {
			// Recompute so the picker re-syncs to the stored value, whether the
			// save came from the inline picker or the modal, and on failure too.
			this.updateDisplayTimeObject();
		}
	}

	onLocationClick() {
		this.editService.openLocationDialog(this.selectedItem);
	}

	async onCoordinatesChange(coordinates: Coordinates | null) {
		this.coordinatesSuggestion = null;
		await this.editService.saveItemCoordinates(this.selectedItem, coordinates);
	}

	async onPlaceSuggestionChosen(suggestion: PlaceSuggestion) {
		const item = this.selectedItem;
		this.coordinatesSuggestion = null;
		const suggestedCoordinates = await this.editService.saveGooglePlace(
			item,
			suggestion.placeId,
		);
		if (suggestedCoordinates && item === this.selectedItem) {
			this.coordinatesSuggestion = { item, coordinates: suggestedCoordinates };
		}
	}

	async onSuggestedCoordinatesAccepted() {
		const acceptedSuggestion = this.coordinatesSuggestion;
		if (!acceptedSuggestion) {
			return;
		}
		this.coordinatesSuggestion = null;
		const isSaved = await this.editService.saveItemCoordinates(
			acceptedSuggestion.item,
			acceptedSuggestion.coordinates,
		);
		const canOfferItAgain =
			!this.coordinatesSuggestion &&
			acceptedSuggestion.item === this.selectedItem;
		if (!isSaved && canOfferItAgain) {
			this.coordinatesSuggestion = acceptedSuggestion;
		}
	}

	onSuggestedCoordinatesDismissed() {
		this.coordinatesSuggestion = null;
	}

	private dropCoordinatesSuggestionOfAnotherItem(): void {
		if (this.coordinatesSuggestion?.item !== this.selectedItem) {
			this.coordinatesSuggestion = null;
		}
	}

	onCoordinatesMapRequested() {
		this.editService.openCoordinateDialog(this.selectedItem);
	}

	onShareClick() {
		this.editService.openShareDialog(this.selectedItem);
	}

	getFolderContentsCount() {
		if (
			this.selectedItem instanceof FolderVO &&
			this.selectedItem.FolderSizeVO
		) {
			const fileCount = this.selectedItem.FolderSizeVO.allRecordCountShallow;
			const folderCount = this.selectedItem.FolderSizeVO.allFolderCountShallow;
			const fileLabel = fileCount > 1 ? 'files' : 'file';
			const folderLabel = folderCount > 1 ? 'folders' : 'folder';

			if (fileCount && folderCount) {
				return `${folderCount} ${folderLabel} and ${fileCount} ${fileLabel}`;
			} else if (fileCount) {
				return `${fileCount} ${fileLabel}`;
			} else if (folderCount) {
				return `${folderCount} ${folderLabel}`;
			} else {
				return 'Empty';
			}
		}
	}
}
