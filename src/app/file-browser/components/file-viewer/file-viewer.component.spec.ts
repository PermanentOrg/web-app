import { CUSTOM_ELEMENTS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import {
	ComponentFixture,
	TestBed,
	fakeAsync,
	flushMicrotasks,
	tick,
} from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { Router, ActivatedRoute } from '@angular/router';
import { Subject } from 'rxjs';
import { HttpClientTestingModule } from '@angular/common/http/testing';

import { RecordVO, ItemVO, TagVOData, ArchiveVO } from '@root/app/models';
import { AccountService } from '@shared/services/account/account.service';
import { DataService } from '@shared/services/data/data.service';
import { EditService } from '@core/services/edit/edit.service';
import { TagsService } from '@core/services/tags/tags.service';
import { PublicProfileService } from '@public/services/public-profile/public-profile.service';
import { ShareLinksService } from '@root/app/share-links/services/share-links.service';
import { ApiService } from '@shared/services/api/api.service';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import { MockComponent, ngMocks } from 'ng-mocks';
import { GetThumbnailPipe } from '@shared/pipes/get-thumbnail.pipe';
import { environment } from '@root/environments/environment';
import { MessageService } from '@shared/services/message/message.service';
import {
	DateTimeModel,
	EdtfService,
} from '@shared/services/edtf-service/edtf.service';
import {
	FileFormat,
	GeneratedFileStatus,
	PermanentFile,
} from '@models/file-vo';
import { RecordPreviewState } from '@models/record-preview-state';
import { EditDateTimeModalService } from '../edit-date-time-modal/edit-date-time-modal.service';
import { TagsComponent } from '../../../shared/components/tags/tags.component';
import { RecordPreviewStateComponent } from '../record-preview-state/record-preview-state.component';
import { FileViewerComponent } from './file-viewer.component';

@Pipe({ name: 'dsFileSize', standalone: false })
class MockFileSizePipe implements PipeTransform {
	transform(value: number): string {
		return value?.toString() || '';
	}
}

@Pipe({ name: 'getAltText', standalone: false })
class MockGetAltTextPipe implements PipeTransform {
	transform(value: any): string {
		return value?.displayName || '';
	}
}

@Pipe({ name: 'prConstants', standalone: false })
class MockPrConstantsPipe implements PipeTransform {
	transform(value: any): any {
		return value;
	}
}

@Pipe({ name: 'prLocation', standalone: false })
class MockPrLocationPipe implements PipeTransform {
	transform(value: any): any {
		return value ? { name: value.name, line1: '', line2: '' } : null;
	}
}

const defaultTagList: TagVOData[] = [
	{
		tagId: 1,
		name: 'tagOne',
		type: 'type.generic.placeholder',
	},
	{
		tagId: 2,
		name: 'tagTwo',
		type: 'type.generic.placeholder',
	},
	{
		tagId: 3,
		name: 'customField:customValueOne',
		type: 'type.tag.metadata.customField',
	},
	{
		tagId: 4,
		name: 'customField:customValueTwo',
		type: 'type.tag.metadata.customField',
	},
];
const defaultItem: ItemVO = new RecordVO({
	displayName: 'Default Item',
	TagVOs: defaultTagList,
	type: 'document',
	folder_linkId: 0,
});
const secondItem: ItemVO = new RecordVO({
	displayName: 'Second Item',
	TagVOs: [],
	type: 'image',
	folder_linkId: 1,
});

interface ActivatedRouteSnapshotData {
	singleFile: boolean;
	isPublicArchive: boolean;
	sharePreviewView?: boolean;
	currentRecord: RecordVO;
}

class MockTagsService {
	public itemTagsObservable = new Subject<TagVOData[]>();
	public tagsObservable = new Subject<TagVOData[]>();

	public getItemTags$() {
		return this.itemTagsObservable;
	}

	public getTags$() {
		return this.tagsObservable;
	}

	public getTags() {
		return defaultTagList;
	}
}

describe('FileViewerComponent', () => {
	let component: FileViewerComponent;
	let fixture: ComponentFixture<FileViewerComponent>;
	let activatedRouteData: ActivatedRouteSnapshotData;
	let folderChildren: ItemVO[];
	let tagsService: MockTagsService;
	let navigatedUrl: string[];
	let savedProperty: { name: string; value: any };
	let savedProperties: Record<string, any>;
	let hasAccess: boolean;
	let openedDialogs: string[];
	let downloaded: boolean;
	let publicProfileService: PublicProfileService;
	let featureFlagsEnabled: Map<string, boolean>;

	function setUpMultipleRecords(...items: ItemVO[]) {
		folderChildren.push(...items);
		activatedRouteData.singleFile = false;
	}

	async function recreateComponent() {
		fixture = TestBed.createComponent(FileViewerComponent);
		component = fixture.componentInstance;
		tagsService = TestBed.inject(TagsService) as unknown as MockTagsService;
		fixture.detectChanges();
		await fixture.whenStable();
	}

	beforeEach(async () => {
		navigatedUrl = [];
		activatedRouteData = {
			singleFile: true,
			isPublicArchive: true,
			currentRecord: defaultItem,
		};
		folderChildren = [];
		savedProperty = undefined;
		savedProperties = undefined;
		hasAccess = true;
		openedDialogs = [];
		downloaded = false;
		publicProfileService = new PublicProfileService();
		featureFlagsEnabled = new Map<string, boolean>();

		await TestBed.configureTestingModule({
			declarations: [
				FileViewerComponent,
				MockComponent(TagsComponent),
				MockFileSizePipe,
				MockGetAltTextPipe,
				MockPrConstantsPipe,
				MockPrLocationPipe,
				GetThumbnailPipe,
			],
			imports: [
				HttpClientTestingModule,
				MockComponent(RecordPreviewStateComponent),
			],
			providers: [
				{
					provide: Router,
					useValue: {
						navigate: async (route: string[]) => {
							navigatedUrl = route;
							return await Promise.resolve(true);
						},
						routerState: {
							snapshot: {
								url: 'exampleUrl.com',
							},
						},
					},
				},
				{
					provide: ActivatedRoute,
					useValue: {
						snapshot: {
							data: activatedRouteData,
						},
					},
				},
				{
					provide: DataService,
					useValue: {
						currentFolder: {
							ChildItemVOs: folderChildren,
						},
						fetchFullItems: async () => {},
						fetchLeanItems: async () => {},
						async downloadFile(_item: RecordVO, _type: string) {
							downloaded = true;
						},
					},
				},
				{
					provide: AccountService,
					useValue: {
						checkMinimumAccess: (_itemAccessRole: any, _minimumAccess: any) =>
							hasAccess,
					},
				},
				{
					provide: EditService,
					useValue: {
						async saveItemVoProperty(_record: any, name: string, value: any) {
							savedProperty = { name: name as string, value };
						},
						async saveItemVoProperties(
							_record: any,
							changes: Record<string, any>,
							_whitelist: any,
						) {
							savedProperties = changes;
						},
						async openLocationDialog(_item: any) {
							openedDialogs.push('location');
						},
						async openTagsDialog(_record: any, _type: any) {
							openedDialogs.push('tags');
						},
					},
				},
				{ provide: TagsService, useClass: MockTagsService },
				{ provide: PublicProfileService, useValue: publicProfileService },
				{
					provide: ShareLinksService,
					useValue: {
						isUnlistedShare: async () => false,
						currentShareToken: null,
					},
				},
				{
					provide: ApiService,
					useValue: {
						record: {
							get: async () => ({ getRecordVO: () => defaultItem }),
							requestReprocess: async () => {},
						},
					},
				},
				{
					provide: FeatureFlagService,
					useValue: {
						isEnabled: (flag: string) => featureFlagsEnabled.get(flag) ?? false,
					},
				},
				{
					provide: MessageService,
					useValue: {
						showError: () => {},
						showMessage: () => {},
					},
				},
				{
					provide: EditDateTimeModalService,
					useValue: {
						open: () => ({ closed: { subscribe: () => {} } }),
					},
				},
			],
			schemas: [CUSTOM_ELEMENTS_SCHEMA],
		}).compileComponents();

		fixture = TestBed.createComponent(FileViewerComponent);
		component = fixture.componentInstance;
		tagsService = TestBed.inject(TagsService) as unknown as MockTagsService;
		fixture.detectChanges();
		await fixture.whenStable();
	});

	it('should create', () => {
		expect(component).not.toBeNull();
	});

	describe('edtf-date feature flag', () => {
		it('should show the EDTF date picker when the edtf-date flag is enabled', async () => {
			featureFlagsEnabled.set('edtf-date', true);
			await recreateComponent();

			expect(component.showEdtfDatePicker).toBe(true);
			expect(
				fixture.nativeElement.querySelector('pr-sidebar-date-picker'),
			).toBeTruthy();
		});

		it('should show the legacy date field and hide the EDTF picker when the edtf-date flag is disabled', async () => {
			featureFlagsEnabled.set('edtf-date', false);
			await recreateComponent();

			expect(component.showEdtfDatePicker).toBe(false);
			expect(
				fixture.nativeElement.querySelector('pr-sidebar-date-picker'),
			).toBeNull();

			const dateRowLabel = Array.from(
				fixture.nativeElement.querySelectorAll('.metadata-table td'),
			).find((td: HTMLElement) => td.textContent?.trim() === 'Date');

			expect(dateRowLabel).toBeTruthy();
		});
	});

	describe('EDTF date handling', () => {
		const recordWithDate = () =>
			new RecordVO({
				type: 'document',
				displayName: 'Dated Doc',
				TagVOs: [],
				displayTime: '1985-05-20',
			});

		beforeEach(() => {
			featureFlagsEnabled.set('edtf-date', true);
		});

		it('should not parse the date or show an error when the edtf-date flag is disabled', async () => {
			featureFlagsEnabled.set('edtf-date', false);
			activatedRouteData.currentRecord = new RecordVO({
				type: 'document',
				displayName: 'Invalid Date Doc',
				TagVOs: [],
				displayTime: 'not-a-valid-edtf-date',
			});
			const showErrorSpy = spyOn(TestBed.inject(MessageService), 'showError');
			await recreateComponent();

			expect(component.displayTimeObject).toBeNull();
			expect(showErrorSpy).not.toHaveBeenCalled();
		});

		it('should compute the cached display time from the record on init', async () => {
			activatedRouteData.currentRecord = recordWithDate();
			await recreateComponent();

			expect(component.displayTimeObject?.date.year).toBe('1985');
		});

		it('should reset the cached display time and show one error when an invalid date is saved', async () => {
			activatedRouteData.currentRecord = recordWithDate();
			await recreateComponent();

			const edtfService = TestBed.inject(EdtfService);
			spyOn(edtfService, 'toEdtfDate').and.throwError('invalid date');
			const showErrorSpy = spyOn(TestBed.inject(MessageService), 'showError');

			await component.onDateSaved({
				date: { year: 'bad' } as never,
				time: { format: 'am' },
			} as DateTimeModel);

			expect(showErrorSpy).toHaveBeenCalledTimes(1);
			expect(component.displayTimeObject?.date.year).toBe('1985');
		});

		it('should save null when the date is cleared to empty', async () => {
			activatedRouteData.currentRecord = recordWithDate();
			await recreateComponent();

			await component.onDateSaved({
				date: { year: '', month: '', day: '' },
				time: { format: 'am' },
			});

			expect(savedProperties).toEqual(
				jasmine.objectContaining({ displayTime: null }),
			);
		});

		it('should save the EDTF string unchanged for a non-empty date', async () => {
			activatedRouteData.currentRecord = recordWithDate();
			await recreateComponent();

			await component.onDateSaved({
				date: { year: '1990', month: '06', day: '15' },
				time: { format: 'am' },
			});

			expect(savedProperties).toEqual(
				jasmine.objectContaining({ displayTime: '1990-06-15' }),
			);
		});

		it('should re-sync the picker to the reverted value after a failed backend save', async () => {
			activatedRouteData.currentRecord = recordWithDate();
			await recreateComponent();

			// Mimic EditService on a server failure: optimistic update now,
			// revert on a later macrotask. The re-sync must wait for this.
			spyOn(TestBed.inject(EditService), 'saveItemVoProperties').and.callFake(
				async (item, changes: any) => {
					item.displayTime = changes.displayTime;
					await new Promise((resolve) => {
						setTimeout(resolve);
					});
					item.displayTime = '1985-05-20';
				},
			);

			await component.onDateSaved({
				date: { year: '1990', month: '06', day: '15' },
				time: { format: 'am' },
			});

			expect(component.displayTimeObject?.date.year).toBe('1985');
		});

		it('should fall back to the displayDT date and time, without a zone, when displayTime is null', async () => {
			activatedRouteData.currentRecord = new RecordVO({
				type: 'document',
				displayName: 'Legacy Doc',
				TagVOs: [],
				displayTime: null,
				displayDT: '1985-05-20T15:00:00Z',
				timezone: 'America/New_York',
			});
			await recreateComponent();

			expect(component.displayTimeObject.date).toEqual({
				year: '1985',
				month: '05',
				day: '20',
			});

			expect(component.displayTimeObject.time.hours).toBe('03');
			expect(component.displayTimeObject.time.timezoneId).toBeUndefined();
		});

		it('should prefer displayTime over displayDT', async () => {
			activatedRouteData.currentRecord = new RecordVO({
				type: 'document',
				displayName: 'Dated Doc',
				TagVOs: [],
				displayTime: '1990-06-15',
				displayDT: '1985-05-20T15:00:00Z',
			});
			await recreateComponent();

			expect(component.displayTimeObject.date.year).toBe('1990');
		});

		it('should show an empty date when neither displayTime nor displayDT is set', async () => {
			activatedRouteData.currentRecord = new RecordVO({
				type: 'document',
				displayName: 'Undated Doc',
				TagVOs: [],
				displayTime: null,
			});
			await recreateComponent();

			expect(component.displayTimeObject).toBeNull();
		});
	});

	it('should have two tags components', () => {
		const tagsComponents = fixture.nativeElement.querySelectorAll('pr-tags');

		expect(tagsComponents.length).toBe(2);
	});

	it('should correctly distinguish between keywords and custom metadata', () => {
		expect(
			component.keywords.find((tag) => tag.name === 'tagOne'),
		).toBeTruthy();

		expect(
			component.keywords.find((tag) => tag.name === 'tagTwo'),
		).toBeTruthy();

		expect(
			component.keywords.find(
				(tag) => tag.name === 'customField:customValueOne',
			),
		).not.toBeTruthy();

		expect(
			component.keywords.find(
				(tag) => tag.name === 'customField:customValueTwo',
			),
		).not.toBeTruthy();

		expect(
			component.customMetadata.find((tag) => tag.name === 'tagOne'),
		).not.toBeTruthy();

		expect(
			component.customMetadata.find((tag) => tag.name === 'tagTwo'),
		).not.toBeTruthy();

		expect(
			component.customMetadata.find(
				(tag) => tag.name === 'customField:customValueOne',
			),
		).toBeTruthy();

		expect(
			component.customMetadata.find(
				(tag) => tag.name === 'customField:customValueTwo',
			),
		).toBeTruthy();
	});

	it('should be able to load multiple record in a folder', async () => {
		setUpMultipleRecords(defaultItem, secondItem);
		recreateComponent();

		expect(component).not.toBeNull();
	});

	it('should listen to tag updates from the tag service', () => {
		tagsService.itemTagsObservable.next([
			{ type: 'type.tag.metadata.customField', name: 'test:metadata' },
			{ type: 'type.generic.placeholder', name: 'tagOne' },
		]);

		expect(component.keywords.length).toBe(1);
		expect(component.customMetadata.length).toBe(1);
	});

	it('should listen to public profile archive updates', () => {
		publicProfileService.archiveBs.next(
			new ArchiveVO({ allowPublicDownload: true }),
		);

		expect(component.allowDownloads).toBeTruthy();
	});

	it('should handle null public profile archive updates', () => {
		publicProfileService.archiveBs.next(
			new ArchiveVO({ allowPublicDownload: true }),
		);
		publicProfileService.archiveBs.next(null);

		expect(component.allowDownloads).toBeFalsy();
	});

	describe('tagsSubscription and keyword filtering', () => {
		it('should update allTags when getTags$ emits', () => {
			const newTags: TagVOData[] = [
				{ tagId: 10, name: 'newTag', type: 'type.generic.placeholder' },
			];
			tagsService.tagsObservable.next(newTags);

			expect((component as any).allTags).toEqual(newTags);
		});

		it('should only include keywords that exist in allTags', async () => {
			const recordTags: TagVOData[] = [
				{ tagId: 1, name: 'tagOne', type: 'type.generic.placeholder' },
				{ tagId: 5, name: 'orphanTag', type: 'type.generic.placeholder' },
			];
			activatedRouteData.currentRecord = new RecordVO({
				displayName: 'Test',
				TagVOs: recordTags,
				type: 'document',
				folder_linkId: 0,
			});
			await recreateComponent();

			expect(component.keywords.find((t) => t.name === 'tagOne')).toBeTruthy();

			expect(
				component.keywords.find((t) => t.name === 'orphanTag'),
			).toBeFalsy();
		});

		it('should exclude keywords not in allTags even after tag service updates', () => {
			tagsService.tagsObservable.next([
				{ tagId: 10, name: 'onlyThis', type: 'type.generic.placeholder' },
			]);

			tagsService.itemTagsObservable.next([
				{ tagId: 10, name: 'onlyThis', type: 'type.generic.placeholder' },
				{
					tagId: 11,
					name: 'notInAllTags',
					type: 'type.generic.placeholder',
				},
			]);

			expect(component.keywords.length).toBe(1);
			expect(component.keywords[0].name).toBe('onlyThis');
		});

		it('should not filter custom metadata by allTags', () => {
			tagsService.itemTagsObservable.next([
				{
					tagId: 20,
					name: 'custom:value',
					type: 'type.tag.metadata.custom',
				},
			]);

			expect(component.customMetadata.length).toBe(1);
			expect(component.customMetadata[0].name).toBe('custom:value');
		});

		it('should show no keywords when allTags is empty', () => {
			tagsService.tagsObservable.next([]);

			tagsService.itemTagsObservable.next([
				{ tagId: 1, name: 'tagOne', type: 'type.generic.placeholder' },
			]);

			expect(component.keywords.length).toBe(0);
		});
	});

	describe('Keyboard Input', () => {
		function keyDown(
			instance: FileViewerComponent,
			key: 'ArrowRight' | 'ArrowLeft',
		) {
			instance.onKeyDown(new KeyboardEvent('keydown', { key }));
		}

		it('should handle right arrow key input', async () => {
			setUpMultipleRecords(defaultItem, secondItem);
			recreateComponent();
			keyDown(component, 'ArrowRight');

			expect(component.currentIndex).toBe(1);
		});

		it('should handle left arrow key input', async () => {
			setUpMultipleRecords(secondItem, defaultItem);
			recreateComponent();
			keyDown(component, 'ArrowLeft');

			expect(component.currentIndex).toBe(0);
		});

		it('does not wrap around on right arrow', async () => {
			setUpMultipleRecords(secondItem, defaultItem);
			recreateComponent();
			keyDown(component, 'ArrowRight');

			expect(component.currentIndex).toBe(1);
		});

		it('does not wrap around on left arrow', async () => {
			setUpMultipleRecords(defaultItem, secondItem);
			recreateComponent();
			keyDown(component, 'ArrowLeft');

			expect(component.currentIndex).toBe(0);
		});

		it('does not increment if the current record is still loading', async () => {
			setUpMultipleRecords(
				defaultItem,
				secondItem,
				new RecordVO({ folder_linkId: 2 }),
			);
			recreateComponent();
			keyDown(component, 'ArrowRight');
			keyDown(component, 'ArrowRight');

			expect(component.currentIndex).toBe(1);
		});

		describe('Navigation after keyboard input', () => {
			it('should navigate if the record is already fully loaded with an archiveNbr', async () => {
				const secondItemWithArchiveNbr = Object.assign({}, secondItem, {
					archiveNbr: '1234-1234',
				});
				setUpMultipleRecords(defaultItem, secondItemWithArchiveNbr);
				recreateComponent();
				keyDown(component, 'ArrowRight');
				await fixture.whenStable();

				expect(navigatedUrl).toContain('1234-1234');
			});

			it('should navigate after the record has been fetched if it is still fetching', async () => {
				const secondItemFetching = Object.assign({}, secondItem, {
					isFetching: true,
					fetched: new Promise<void>((resolve) => {
						resolve();
					}),
				});
				setUpMultipleRecords(defaultItem, secondItemFetching);
				recreateComponent();
				keyDown(component, 'ArrowRight');
				secondItemFetching.archiveNbr = '1234-1234';
				await fixture.whenStable();

				expect(navigatedUrl).toContain('1234-1234');
			});
		});
	});

	describe('URLs of PDF files', () => {
		function setUpCurrentRecord(
			typeOfOriginal: string,
			fileURLOfOriginal: string | false = 'http://example.com/original',
		) {
			activatedRouteData.currentRecord = new RecordVO({
				type: 'document',
				displayName: 'Test Doc',
				TagVOs: [],
				FileVOs: [
					{
						format: 'file.format.original',
						type: typeOfOriginal,
						fileURL: fileURLOfOriginal,
					},
					{
						format: 'file.format.converted',
						type: 'odt',
						fileURL: 'http://example.com/ignored',
					},
					{
						format: 'file.format.converted',
						type: 'pdf',
						fileURL: 'http://example.com/used',
					},
				],
			});
		}
		function expectSantizedUrlToContain(
			instance: FileViewerComponent,
			phrase: string,
		) {
			const url = instance.getDocumentUrl();

			expect(url).toBeTruthy();
			// Access the internal URL from SafeResourceUrl
			const internalUrl = (url as any).changingThisBreaksApplicationSecurity;

			expect(internalUrl).toContain(phrase);
		}
		it('can get the URL of a document', async () => {
			setUpCurrentRecord('doc');
			recreateComponent();
			await fixture.whenStable();
			expectSantizedUrlToContain(component, 'used');
		});

		it('will prefer the URL of the original if it is a PDF', async () => {
			setUpCurrentRecord('pdf');
			recreateComponent();
			await fixture.whenStable();
			expectSantizedUrlToContain(component, 'original');
		});

		it('will prefer the URL of the original if it is a TXT file', async () => {
			setUpCurrentRecord('txt');
			recreateComponent();
			await fixture.whenStable();
			expectSantizedUrlToContain(component, 'original');
		});

		it('will have a falsy document URL if it is not a document', async () => {
			expect(component.getDocumentUrl()).toBeFalsy();
		});

		it('will have a falsy document URL if the URL is falsy', async () => {
			setUpCurrentRecord('pdf', false);
			recreateComponent();
			await fixture.whenStable();

			expect(component.getDocumentUrl()).toBeFalsy();
		});

		it('will skip a failed original listed before the good one', async () => {
			activatedRouteData.currentRecord = new RecordVO({
				type: 'document',
				displayName: 'Test Doc',
				TagVOs: [],
				FileVOs: [
					{
						format: 'file.format.original',
						type: 'pdf',
						size: null,
						fileURL: null,
					},
					{
						format: 'file.format.original',
						type: 'pdf',
						size: 1315957,
						fileURL: 'http://example.com/original',
					},
				],
			});
			recreateComponent();
			await fixture.whenStable();
			expectSantizedUrlToContain(component, 'original');
		});
	});

	describe('Replay URLs for web archives', () => {
		function setUpWebArchiveRecord() {
			activatedRouteData.currentRecord = new RecordVO({
				type: 'type.record.web_archive',
				displayName: 'Test Web Archive',
				TagVOs: [],
				FileVOs: [
					{
						format: 'file.format.original',
						type: 'wacz',
						fileURL: 'http://example.com/archive.wacz',
					},
				],
			});
		}

		it('should set replayUrl for web archive records', async () => {
			setUpWebArchiveRecord();
			recreateComponent();
			await fixture.whenStable();

			expect(component.replayUrl).toBeTruthy();
			const internalUrl = (component.replayUrl as any)
				.changingThisBreaksApplicationSecurity;

			expect(internalUrl.startsWith(environment.replayBaseUrl)).toBe(true);
		});

		it('should have null replayUrl for non-web-archive records', async () => {
			activatedRouteData.currentRecord = new RecordVO({
				type: 'document',
				displayName: 'Test Document',
				TagVOs: [],
			});
			recreateComponent();
			await fixture.whenStable();

			expect(component.replayUrl).toBeNull();
		});
	});

	describe('Component API', () => {
		function setAccess(access: boolean) {
			hasAccess = access;
			activatedRouteData.isPublicArchive = false;
		}
		it('can close the file viewer', () => {
			component.close();

			expect(navigatedUrl).toContain('.');
		});

		it('can finish editing', async () => {
			await component.onFinishEditing('displayName', 'Test');

			expect(savedProperty.name).toBe('displayName');
			expect(savedProperty.value).toBe('Test');
		});

		it('can open the location dialog with edit permissions', async () => {
			setAccess(true);
			recreateComponent();
			component.canEdit = true;
			component.onLocationClick();
			await fixture.whenStable();

			expect(openedDialogs).toContain('location');
		});

		it('cannot open the location dialog without edit permissions', async () => {
			setAccess(false);
			recreateComponent();
			component.onLocationClick();
			await fixture.whenStable();

			expect(openedDialogs).not.toContain('location');
		});

		it('can open the tags dialog with edit permissions', async () => {
			setAccess(true);
			recreateComponent();
			component.canEdit = true;
			component.onTagsClick('keyword');
			await fixture.whenStable();

			expect(openedDialogs).toContain('tags');
		});

		it('cannot open the tags dialog with edit permissions', async () => {
			setAccess(false);
			recreateComponent();
			component.onTagsClick('keyword');
			await fixture.whenStable();

			expect(openedDialogs).not.toContain('tags');
		});

		it('can download items', async () => {
			component.onDownloadClick();
			await fixture.whenStable();

			expect(downloaded).toBeTrue();
		});

		it('should display "Click to add location" on fullscreen view', () => {
			component.canEdit = true;
			fixture.detectChanges();
			const locationSpan = fixture.nativeElement.querySelector('.add-location');

			expect(locationSpan.textContent.trim()).toBe('Click to add location');
		});
	});

	describe('Access copy states', () => {
		function buildFile(format: FileFormat, type: string): PermanentFile {
			return {
				fileId: 1,
				size: 100,
				format,
				fileURL: `https://example.com/${type}`,
				downloadURL: `https://example.com/download/${type}`,
				type,
			};
		}

		function buildRecord(
			recordType: string,
			files: PermanentFile[],
			accessCopyStatus: GeneratedFileStatus | null,
		): RecordVO {
			return new RecordVO({
				displayName: 'Grandma Ruth',
				TagVOs: [],
				type: recordType,
				FileVOs: files,
				accessCopyStatus,
			});
		}

		const docxOriginal = buildFile(
			FileFormat.Original,
			'type.file.document.docx',
		);
		const preparingDocument = () =>
			buildRecord(
				'type.record.document',
				[docxOriginal],
				GeneratedFileStatus.Processing,
			);
		const documentWithItsCopy = () =>
			buildRecord(
				'type.record.document',
				[
					docxOriginal,
					buildFile(FileFormat.ArchivematicaAccess, 'type.file.pdf.pdf'),
				],
				GeneratedFileStatus.Ok,
			);

		function openViewerOn(record: RecordVO): void {
			activatedRouteData.currentRecord = record;
			fixture = TestBed.createComponent(FileViewerComponent);
			component = fixture.componentInstance;
			fixture.detectChanges();
			flushMicrotasks();
			fixture.detectChanges();
		}

		function closeViewer(): void {
			fixture.destroy();
			tick();
		}

		function findPreviewState() {
			return fixture.debugElement.query(
				By.directive(RecordPreviewStateComponent),
			);
		}

		function stubRecordRefresh(refreshedRecord: RecordVO): jasmine.Spy {
			return spyOn(TestBed.inject(ApiService).record, 'get').and.resolveTo({
				getRecordVO: () => refreshedRecord,
			} as any);
		}

		it('shows the preparing screen for a document whose copy is being made', fakeAsync(() => {
			openViewerOn(preparingDocument());
			const previewState = findPreviewState();

			expect(previewState).toBeTruthy();
			expect(ngMocks.input(previewState, 'previewState')).toBe(
				RecordPreviewState.Preparing,
			);

			expect(ngMocks.input(previewState, 'fileExtension')).toBe('docx');
			expect(fixture.nativeElement.querySelector('iframe')).toBeNull();
			closeViewer();
		}));

		it('shows the failed screen for a document whose copy could not be made', fakeAsync(() => {
			openViewerOn(
				buildRecord(
					'type.record.document',
					[docxOriginal],
					GeneratedFileStatus.Failed,
				),
			);

			expect(ngMocks.input(findPreviewState(), 'previewState')).toBe(
				RecordPreviewState.Failed,
			);
			closeViewer();
		}));

		it('shows the preparing screen for a TIFF, whose original a browser cannot display', fakeAsync(() => {
			openViewerOn(
				buildRecord(
					'type.record.image',
					[buildFile(FileFormat.Original, 'type.file.image.tiff')],
					GeneratedFileStatus.Processing,
				),
			);

			expect(ngMocks.input(findPreviewState(), 'previewState')).toBe(
				RecordPreviewState.Preparing,
			);
			closeViewer();
		}));

		it('shows a JPEG from its original even while its copy is being made', fakeAsync(() => {
			openViewerOn(
				buildRecord(
					'type.record.image',
					[buildFile(FileFormat.Original, 'type.file.image.jpeg')],
					GeneratedFileStatus.Processing,
				),
			);

			expect(component.previewState).toBe(RecordPreviewState.Ready);
			expect(findPreviewState()).toBeNull();
			closeViewer();
		}));

		it('re-checks a preparing record after 10 seconds and shows it once its copy is ready', fakeAsync(() => {
			const refreshSpy = stubRecordRefresh(documentWithItsCopy());
			openViewerOn(preparingDocument());
			tick(9999);

			expect(refreshSpy).not.toHaveBeenCalled();

			tick(1);
			flushMicrotasks();
			fixture.detectChanges();

			expect(refreshSpy).toHaveBeenCalledTimes(1);
			expect(component.previewState).toBe(RecordPreviewState.Ready);
			expect(findPreviewState()).toBeNull();
			closeViewer();
		}));

		it('keeps re-checking while the copy is still being made', fakeAsync(() => {
			const refreshSpy = stubRecordRefresh(preparingDocument());
			openViewerOn(preparingDocument());
			tick(10000);
			flushMicrotasks();
			tick(10000);
			flushMicrotasks();

			expect(refreshSpy).toHaveBeenCalledTimes(2);
			closeViewer();
		}));

		it('keeps re-checking after a failed request', fakeAsync(() => {
			const refreshSpy = spyOn(
				TestBed.inject(ApiService).record,
				'get',
			).and.rejectWith(new Error('network down'));
			openViewerOn(preparingDocument());
			tick(10000);
			flushMicrotasks();
			tick(10000);
			flushMicrotasks();

			expect(refreshSpy).toHaveBeenCalledTimes(2);
			closeViewer();
		}));

		it('stops re-checking once the viewer is closed', fakeAsync(() => {
			const refreshSpy = stubRecordRefresh(preparingDocument());
			openViewerOn(preparingDocument());
			closeViewer();
			tick(10000);

			expect(refreshSpy).not.toHaveBeenCalled();
		}));

		it('downloads the original from the state screen', fakeAsync(() => {
			activatedRouteData.isPublicArchive = false;
			openViewerOn(preparingDocument());
			findPreviewState().triggerEventHandler('downloadOriginal', undefined);
			flushMicrotasks();

			expect(downloaded).toBeTrue();
			closeViewer();
		}));

		it('does not offer the download in a public archive that disallows downloads', fakeAsync(() => {
			activatedRouteData.isPublicArchive = true;
			openViewerOn(preparingDocument());

			expect(ngMocks.input(findPreviewState(), 'canDownload')).toBeFalse();
			closeViewer();
		}));

		describe('trying again on a document whose copy could not be made', () => {
			const failedDocument = () =>
				Object.assign(
					buildRecord(
						'type.record.document',
						[docxOriginal],
						GeneratedFileStatus.Failed,
					),
					{ recordId: 42 },
				);

			function tryAgain(): void {
				findPreviewState().triggerEventHandler('retry', undefined);
				fixture.detectChanges();
				flushMicrotasks();
				fixture.detectChanges();
			}

			beforeEach(() => {
				activatedRouteData.isPublicArchive = false;
			});

			it('offers to try again in the workspace', fakeAsync(() => {
				openViewerOn(failedDocument());

				expect(ngMocks.input(findPreviewState(), 'canRetry')).toBeTrue();
				closeViewer();
			}));

			it('does not offer to try again in a public archive', fakeAsync(() => {
				activatedRouteData.isPublicArchive = true;
				openViewerOn(failedDocument());

				expect(ngMocks.input(findPreviewState(), 'canRetry')).toBeFalse();
				closeViewer();
			}));

			it('does not offer to try again in a share preview', fakeAsync(() => {
				activatedRouteData.sharePreviewView = true;
				openViewerOn(failedDocument());

				expect(ngMocks.input(findPreviewState(), 'canRetry')).toBeFalse();
				closeViewer();
			}));

			it('asks stela to reprocess the record and shows the preparing screen', fakeAsync(() => {
				const requestReprocess = spyOn(
					TestBed.inject(ApiService).record,
					'requestReprocess',
				).and.resolveTo();
				openViewerOn(failedDocument());

				tryAgain();

				expect(requestReprocess).toHaveBeenCalledOnceWith(42);
				expect(ngMocks.input(findPreviewState(), 'previewState')).toBe(
					RecordPreviewState.Preparing,
				);
				closeViewer();
			}));

			it('shows the record once its new copy is ready', fakeAsync(() => {
				stubRecordRefresh(documentWithItsCopy());
				openViewerOn(failedDocument());

				tryAgain();
				tick(10000);
				flushMicrotasks();
				fixture.detectChanges();

				expect(component.previewState).toBe(RecordPreviewState.Ready);
				expect(findPreviewState()).toBeNull();
				closeViewer();
			}));

			it('brings the failed screen back when the request fails', fakeAsync(() => {
				spyOn(
					TestBed.inject(ApiService).record,
					'requestReprocess',
				).and.rejectWith(new Error('stela is down'));
				const showError = spyOn(TestBed.inject(MessageService), 'showError');
				openViewerOn(failedDocument());

				tryAgain();

				expect(ngMocks.input(findPreviewState(), 'previewState')).toBe(
					RecordPreviewState.Failed,
				);

				expect(showError).toHaveBeenCalled();
				closeViewer();
			}));
		});
	});

	describe('displayTime fallback', () => {
		it('should prefer displayTime over displayDT when both are set', () => {
			component.currentRecord = new RecordVO({
				displayTime: '1985-05-20',
				displayDT: '1985-05-20T00:00:00',
			});

			const displayValue =
				component.currentRecord.displayTime ||
				component.currentRecord.displayDT;

			expect(displayValue).toBe('1985-05-20');
		});

		it('should fall back to displayDT when displayTime is not set', () => {
			component.currentRecord = new RecordVO({
				displayDT: '2024-01-01T00:00:00',
			});

			const displayValue =
				component.currentRecord.displayTime ||
				component.currentRecord.displayDT;

			expect(displayValue).toBe('2024-01-01T00:00:00.000Z');
		});
	});
});
