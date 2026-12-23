import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ElementRef, Pipe, PipeTransform } from '@angular/core';
import { Subject, of } from 'rxjs';
import { ActivatedRoute, Router, provideRouter } from '@angular/router';

import { DataService } from '@shared/services/data/data.service';
import { DataStatus } from '@models/data-status.enum';
import { PromptService } from '@shared/services/prompt/prompt.service';
import { ApiService } from '@shared/services/api/api.service';
import { MessageService } from '@shared/services/message/message.service';
import { AccountService } from '@shared/services/account/account.service';
import { DragService } from '@shared/services/drag/drag.service';
import { ShareLinksService } from '@root/app/share-links/services/share-links.service';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import { EditService } from '@core/services/edit/edit.service';
import { DeviceService } from '@shared/services/device/device.service';
import { provideNoopAnimations } from '@angular/platform-browser/animations';
import { GetThumbnailPipe } from '@shared/pipes/get-thumbnail.pipe';
import { EdtfDateDisplayComponent } from '@shared/components/edtf-date-display/edtf-date-display.component';
import { By } from '@angular/platform-browser';
import { FileFormat, GeneratedFileStatus } from '@models/file-vo';
import { FolderView } from '@shared/services/folder-view/folder-view.enum';
import { RecordTypeThumbnailComponent } from '../record-type-thumbnail/record-type-thumbnail.component';
import { RecordConversionStatusComponent } from '../record-conversion-status/record-conversion-status.component';
import { RecordConversionActionsComponent } from '../record-conversion-actions/record-conversion-actions.component';
import { FileListItemComponent } from './file-list-item.component';

@Pipe({ name: 'itemTypeIcon' })
class MockItemTypeIconPipe implements PipeTransform {
	transform(value: any): any {
		return value;
	}
}

@Pipe({ name: 'prDate' })
export class MockPrDatePipe implements PipeTransform {
	transform(value: any, ...args: any[]): string {
		return String(value ?? '');
	}
}

@Pipe({ name: 'prConstants' })
export class MockPrConstantsPipe implements PipeTransform {
	transform(value: string): string {
		return `mocked-${value}`;
	}
}

const buildTestItem = (): any =>
	({
		displayDT: new Date().toISOString(),
		displayName: 'Test Item',
		archiveNbr: '123',
		folder_linkId: '456',
		type: '',
		isFolder: false,
		isRecord: false,
		dataStatus: 0,
		isFetching: false,
		update: jasmine.createSpy(),
		fetched: Promise.resolve(true),
	}) as any;

describe('FileListItemComponent', () => {
	let component: FileListItemComponent;
	let fixture: ComponentFixture<FileListItemComponent>;
	let editService: EditService;
	let thumbnailUpdatedSubject: Subject<any>;

	const activatedRouteMock = {
		snapshot: {
			data: {},
		},
		parent: {
			snapshot: {
				data: {
					sharePreviewVO: {
						previewToggle: 1,
					},
				},
			},
		},
	};

	const mockEditService = {
		moveItems: jasmine.createSpy().and.returnValue(Promise.resolve()),
		updateItems: jasmine.createSpy().and.returnValue(Promise.resolve()),
	};

	const mockDeviceService = {
		isMobileWidth: jasmine.createSpy().and.returnValue(false),
	};

	const mockFeatureFlagService = {
		isEnabled: jasmine.createSpy().and.returnValue(false),
	};

	beforeEach(async () => {
		thumbnailUpdatedSubject = new Subject<any>();

		mockFeatureFlagService.isEnabled.and.returnValue(false);

		await TestBed.configureTestingModule({
			imports: [
				MockItemTypeIconPipe,
				MockPrDatePipe,
				MockPrConstantsPipe,
				EdtfDateDisplayComponent,
				RecordTypeThumbnailComponent,
				RecordConversionStatusComponent,
				RecordConversionActionsComponent,
			],
			declarations: [FileListItemComponent, GetThumbnailPipe],
			providers: [
				provideNoopAnimations(),
				provideRouter([]),
				{ provide: ActivatedRoute, useValue: activatedRouteMock },
				{ provide: ElementRef, useValue: { nativeElement: {} } },
				{
					provide: DataService,
					useValue: {
						registerItem: jasmine.createSpy(),
						unregisterItem: jasmine.createSpy(),
						getSelectedItems: () => new Map(),
						beginPreparingForNavigate: jasmine.createSpy(),
						fetchLeanItems: jasmine.createSpy(),
						setItemMultiSelectStatus: jasmine.createSpy(),
						thumbnailUpdated$: () => thumbnailUpdatedSubject.asObservable(),
						currentFolder: { type: '' },
					},
				},
				{
					provide: PromptService,
					useValue: {
						prompt: jasmine
							.createSpy()
							.and.returnValue(
								Promise.resolve({ displayName: 'Updated Name' }),
							),
						confirm: jasmine.createSpy().and.returnValue(Promise.resolve()),
					},
				},
				{
					provide: ApiService,
					useValue: {
						folder: { getWithChildren: jasmine.createSpy() },
						record: {
							requestReprocess: jasmine.createSpy().and.resolveTo(),
						},
					},
				},
				{
					provide: MessageService,
					useValue: { showError: jasmine.createSpy() },
				},
				{
					provide: AccountService,
					useValue: {
						getArchive: () => ({ archiveId: '123' }),
						checkMinimumAccess: () => true,
					},
				},
				{
					provide: DragService,
					useValue: {
						events: () => of(),
						dispatch: jasmine.createSpy(),
						getDestinationFromDropTarget: () => ({
							displayName: 'Target Folder',
						}),
					},
				},
				{
					provide: ShareLinksService,
					useValue: {
						isUnlistedShare: async () => await Promise.resolve(false),
					},
				},
				{ provide: EditService, useValue: mockEditService },
				{ provide: DeviceService, useValue: mockDeviceService },
				{ provide: FeatureFlagService, useValue: mockFeatureFlagService },
			],
		}).compileComponents();

		fixture = TestBed.createComponent(FileListItemComponent);
		component = fixture.componentInstance;
		editService = TestBed.inject(EditService);

		component.item = buildTestItem();

		component.folderView = '' as any;
		fixture.detectChanges();
	});

	it('should create', () => {
		expect(component).toBeTruthy();
	});

	it('should register and unregister item', async () => {
		await component.ngOnInit();

		expect(TestBed.inject(DataService).registerItem).toHaveBeenCalled();
		component.ngOnDestroy();
	});

	it('should handle drag events', () => {
		const dragEvent = {
			type: 'start',
			srcComponent: {},
			targetTypes: ['folder'],
		} as any;
		component.item.isFolder = true;
		component.onDragServiceEvent(dragEvent);

		expect(component.isDragTarget).toBeTrue();
	});

	it('should handle drop and confirm move', async () => {
		await component.onDrop({} as any);

		expect(editService.moveItems).toHaveBeenCalled();
	});

	it('should reject drop and show error', async () => {
		editService.moveItems = jasmine
			.createSpy()
			.and.returnValue(Promise.reject({ getMessage: () => 'Error' }));
		await component.onDrop({} as any).catch(() => {
			expect(TestBed.inject(MessageService).showError).toHaveBeenCalledWith({
				message: 'Error occurred',
			});
		});
	});

	it('should preview unlisted record', () => {
		component.isUnlistedShare = true;
		component.item.isFolder = false;
		spyOn(component, 'goToItem');
		component.onItemClick({} as MouseEvent);

		expect(component.goToItem).toHaveBeenCalled();
	});

	it('should emit itemClicked on mobile or non-selectable', () => {
		component.isUnlistedShare = false;
		component.canSelect = false;
		mockDeviceService.isMobileWidth.and.returnValue(true);
		spyOn(component.itemClicked, 'emit');
		spyOn(component, 'goToItem');
		component.onItemClick(new MouseEvent('click'));

		expect(component.goToItem).toHaveBeenCalled();
		expect(component.itemClicked.emit).toHaveBeenCalled();
	});

	it('should handle double click and clear timeout', () => {
		(component as any).singleClickTimeout = setTimeout(() => {}, 100);
		spyOn(component, 'goToItem');
		component.onItemDoubleClick();

		expect((component as any).singleClickTimeout).toBeNull();
		expect(component.goToItem).toHaveBeenCalled();
	});

	it('should emit itemClicked on single click', (done) => {
		spyOn(component.itemClicked, 'emit');
		component.onItemSingleClick(new MouseEvent('click'));
		setTimeout(() => {
			expect(component.itemClicked.emit).toHaveBeenCalled();
			done();
		}, 150);
	});

	it('should handle touch click', () => {
		const mockTouch = { clientX: 100, clientY: 100 };
		const touchStartEvent = { touches: { item: () => mockTouch } };
		const touchEndEvent = {
			changedTouches: { item: () => mockTouch },
			preventDefault: () => {},
			target: {
				classList: {
					contains: () => false,
				},
			},
		};
		spyOn(component, 'onItemClick');
		component.onItemTouchStart(touchStartEvent);
		component.onItemTouchEnd(touchEndEvent as any);

		expect(component.onItemClick).toHaveBeenCalled();
	});

	it('should prompt for update and save changes', async () => {
		await component.promptForUpdate();

		expect(component.item.update).toHaveBeenCalled();
		expect(editService.updateItems).toHaveBeenCalled();
	});

	it('should resolve update if no changes', () => {
		const { promise, resolve, reject } = Promise.withResolvers();
		component.item.displayName = 'Same';
		component.saveUpdates({ displayName: 'Same' }, { resolve, reject });
		promise.then(() => {
			expect(component.item.update).not.toHaveBeenCalled();
		});
	});

	it('should reject update and restore original data', async () => {
		const { promise, resolve, reject } = Promise.withResolvers();
		editService.updateItems = jasmine
			.createSpy()
			.and.returnValue(Promise.reject({ getMessage: () => 'Error' }));
		component.saveUpdates({ displayName: 'New' }, { resolve, reject });
		try {
			await promise;
		} catch {
			expect(component.item.update).toHaveBeenCalledWith({
				displayName: 'Test Item',
			});

			expect(TestBed.inject(MessageService).showError).toHaveBeenCalled();
		}
	});

	it('should update multi-select status', () => {
		component.isMultiSelected = true;
		component.onMultiSelectChange();

		expect(
			TestBed.inject(DataService).setItemMultiSelectStatus,
		).toHaveBeenCalledWith(component.item, true);
	});

	it('should emit itemVisible on intersection', () => {
		spyOn(component.itemVisible, 'emit');
		component.onIntersection({ target: {} as Element, visible: true });

		expect(component.itemVisible.emit).toHaveBeenCalled();
	});

	it('should toggle hover flags', () => {
		component.onMouseOverName();

		expect(component.isNameHovered).toBeTrue();
		component.onMouseLeaveName();

		expect(component.isNameHovered).toBeFalse();
	});

	it('should set random preview thumbnail for non-unlisted share records', async () => {
		const router = TestBed.inject(Router);
		(router.routerState.snapshot as any).url = '/share/test';

		const shareLinksService = TestBed.inject(ShareLinksService);
		spyOn(shareLinksService, 'isUnlistedShare').and.returnValue(
			Promise.resolve(false),
		);
		component.item.isRecord = true;
		component.item.type = 'type.record.image';

		await component.ngOnInit();

		expect(component.recordThumbnailUrl).toBeDefined();
		expect(component.recordThumbnailUrl).toMatch(
			/^assets\/img\/preview\/preview-\d+\.jpg$/,
		);

		(router.routerState.snapshot as any).url = '/';
	});

	it('should not replace the stock preview when a thumbnail arrives later', async () => {
		// ngOnInit runs again below, so tear down the subscription the init in
		// beforeEach left behind and start from a single one, the way a real
		// component instance does.
		component.ngOnDestroy();

		const router = TestBed.inject(Router);
		(router.routerState.snapshot as any).url = '/share/test';

		const shareLinksService = TestBed.inject(ShareLinksService);
		spyOn(shareLinksService, 'isUnlistedShare').and.returnValue(
			Promise.resolve(false),
		);
		component.item.isRecord = true;
		component.item.type = 'type.record.image';

		await component.ngOnInit();

		const stockPreview = component.recordThumbnailUrl;

		expect(stockPreview).toMatch(/^assets\/img\/preview\/preview-\d+\.jpg$/);

		component.item.thumbURL200 = 'https://example.com/thumb.jpg';
		thumbnailUpdatedSubject.next(component.item);

		expect(component.recordThumbnailUrl).toBe(stockPreview);

		(router.routerState.snapshot as any).url = '/';
	});

	it('should not expose the real thumbnail until the share type is known', async () => {
		const router = TestBed.inject(Router);
		(router.routerState.snapshot as any).url = '/share/test';

		const shareLinksService = TestBed.inject(ShareLinksService);
		let resolveIsUnlistedShare: (isUnlisted: boolean) => void = () => {};
		spyOn(shareLinksService, 'isUnlistedShare').and.returnValue(
			new Promise<boolean>((resolve) => {
				resolveIsUnlistedShare = resolve;
			}),
		);
		component.item.isRecord = true;
		component.item.type = 'type.record.image';
		component.item.thumbURL200 = 'https://example.com/thumb.jpg';

		// Deliberately not awaited: a listed share must not show the real
		// thumbnail in the window before isUnlistedShare() settles.
		const init = component.ngOnInit();

		expect(component.recordThumbnailUrl).toBeUndefined();

		resolveIsUnlistedShare(false);
		await init;

		expect(component.recordThumbnailUrl).toMatch(
			/^assets\/img\/preview\/preview-\d+\.jpg$/,
		);

		(router.routerState.snapshot as any).url = '/';
	});

	it('should show the real thumbnail on an unlisted share', async () => {
		const router = TestBed.inject(Router);
		(router.routerState.snapshot as any).url = '/share/test';

		const shareLinksService = TestBed.inject(ShareLinksService);
		spyOn(shareLinksService, 'isUnlistedShare').and.returnValue(
			Promise.resolve(true),
		);
		component.item.isRecord = true;
		component.item.type = 'type.record.image';
		component.item.thumbURL200 = 'https://example.com/thumb.jpg';

		await component.ngOnInit();

		expect(component.recordThumbnailUrl).toBe('https://example.com/thumb.jpg');

		(router.routerState.snapshot as any).url = '/';
	});

	it('should always set real thumbnail URL on init', async () => {
		component.item.isRecord = true;
		component.item.type = 'type.record.image';
		component.item.thumbURL200 = 'https://example.com/thumb.jpg';

		await component.ngOnInit();

		expect(component.recordThumbnailUrl).toBe('https://example.com/thumb.jpg');
	});

	it('should set the real thumbnail without waiting outside a share preview', async () => {
		component.ngOnDestroy();
		component.item.isRecord = true;
		component.item.type = 'type.record.image';
		component.item.thumbURL200 = 'https://example.com/thumb.jpg';

		// Deliberately not awaited: outside a share preview there is no share type
		// to wait for, so the thumbnail belongs to the first render.
		const init = component.ngOnInit();

		expect(component.recordThumbnailUrl).toBe('https://example.com/thumb.jpg');

		await init;
	});

	it('should pick up a thumbnail added to the item after init', async () => {
		component.ngOnDestroy();
		component.item.isRecord = true;
		component.item.type = 'type.record.image';

		await component.ngOnInit();

		expect(component.recordThumbnailUrl).toBeUndefined();

		// The thumbnail refresh poll in DataService mutates the existing item
		// rather than replacing it, then announces the item it wrote to.
		component.item.thumbnail256 = 'https://example.com/256';
		thumbnailUpdatedSubject.next(component.item);

		expect(component.recordThumbnailUrl).toBe('https://example.com/256');
	});

	it('should ignore a thumbnail update for a different item', async () => {
		component.ngOnDestroy();
		component.item.isRecord = true;
		component.item.type = 'type.record.image';

		await component.ngOnInit();

		component.item.thumbnail256 = 'https://example.com/256';
		// Same folder_linkId, different instance: only the item this row renders
		// counts, so the update belongs to some other row.
		thumbnailUpdatedSubject.next({
			folder_linkId: component.item.folder_linkId,
			thumbnail256: 'https://example.com/other',
		});

		expect(component.recordThumbnailUrl).toBeUndefined();
	});

	it('should show the record type tile instead of a blank square when there is no thumbnail', async () => {
		component.ngOnDestroy();
		component.item.isRecord = true;
		component.item.type = 'type.record.document';

		await component.ngOnInit();
		fixture.detectChanges();

		const element: HTMLElement = fixture.nativeElement;

		expect(element.querySelector('pr-record-type-thumbnail')).not.toBeNull();
		expect(element.querySelector('[prBgImage]')).toBeNull();
	});

	it('should swap the record type tile for the thumbnail once it arrives', async () => {
		component.ngOnDestroy();
		component.item.isRecord = true;
		component.item.type = 'type.record.image';

		await component.ngOnInit();
		fixture.detectChanges();

		component.item.thumbnail256 = 'https://example.com/256';
		thumbnailUpdatedSubject.next(component.item);
		fixture.detectChanges();

		const element: HTMLElement = fixture.nativeElement;

		expect(element.querySelector('pr-record-type-thumbnail')).toBeNull();
		expect(element.querySelector('[prBgImage]')).not.toBeNull();
	});

	it('should show the record type tile for archives', async () => {
		component.ngOnDestroy();
		component.item.isRecord = true;
		component.item.type = 'type.record.archive';

		await component.ngOnInit();
		fixture.detectChanges();

		const element: HTMLElement = fixture.nativeElement;

		expect(element.querySelector('pr-record-type-thumbnail')).not.toBeNull();
	});

	it('should stop applying thumbnail updates once destroyed', async () => {
		component.ngOnDestroy();
		component.item.isRecord = true;
		component.item.type = 'type.record.image';

		await component.ngOnInit();
		component.ngOnDestroy();

		component.item.thumbnail256 = 'https://example.com/256';
		thumbnailUpdatedSubject.next(component.item);

		expect(component.recordThumbnailUrl).toBeUndefined();
	});

	['type.folder.root.share', 'share-root'].forEach((shareRootType) => {
		it(`should open a record shared with you in the shares viewer (${shareRootType})`, async () => {
			const router = TestBed.inject(Router);
			spyOn(router, 'navigate');
			TestBed.inject(DataService).currentFolder.type = shareRootType as any;
			component.isMyItem = false;
			component.item = { ...buildTestItem(), dataStatus: DataStatus.Lean };

			await component.goToItem();

			expect(router.navigate).toHaveBeenCalledWith(['/shares/record', '123']);
		});
	});

	it('should display displayTime instead of displayDT when displayTime is set', () => {
		component.item.displayTime = '2020-06-10';
		component.item.displayDT = '2023-01-01T00:00:00.000Z';
		fixture.detectChanges();

		const secondRowDate =
			fixture.nativeElement.querySelector('.second-row span')?.textContent;

		expect(secondRowDate).toContain('2020-06-10');
		expect(secondRowDate).not.toContain('2023-01-01');
	});

	it('should display displayDT when displayTime is not set', () => {
		component.item.displayTime = undefined;
		component.item.displayDT = '2023-01-01T00:00:00.000Z';
		fixture.detectChanges();

		const secondRowDate =
			fixture.nativeElement.querySelector('.second-row span')?.textContent;

		expect(secondRowDate).toContain('2023-01-01T00:00:00.000Z');
	});

	it('should display only the start date when displayTime is an EDTF interval', () => {
		component.item.displayTime = '2020-06-10/2026-06-15';
		component.item.displayDT = '2023-01-01T00:00:00.000Z';
		fixture.detectChanges();

		const secondRowDate =
			fixture.nativeElement.querySelector('.second-row span')?.textContent;

		expect(secondRowDate).toContain('2020-06-10');
		expect(secondRowDate).not.toContain('2026-06-15');
		expect(secondRowDate).not.toContain('2023-01-01');
	});

	it('should fall back to displayDT when the EDTF interval has an open start', () => {
		component.item.displayTime = '../2026-06-15';
		component.item.displayDT = '2023-01-01T00:00:00.000Z';
		fixture.detectChanges();

		const secondRowDate =
			fixture.nativeElement.querySelector('.second-row span')?.textContent;

		expect(secondRowDate).toContain('2023-01-01T00:00:00.000Z');
	});

	it('should base the public-archive date on displayTime when it is set', async () => {
		component.item.displayTime = '2020-06-10';
		component.item.displayDT = '2023-01-01T00:00:00.000Z';

		await component.ngOnInit();

		expect(component.date).toContain('2020');
		expect(component.date).not.toContain('2023');
	});

	it('should fall back to displayDT for the public-archive date when displayTime is not set', async () => {
		component.item.displayTime = undefined;
		component.item.displayDT = '2023-03-15T12:00:00.000Z';

		await component.ngOnInit();

		expect(component.date).toContain('2023');
	});

	it('should use the interval start for the public-archive date when displayTime is an EDTF interval', async () => {
		component.item.displayTime = '2020-06-10/2026-06-15';
		component.item.displayDT = '2023-01-01T00:00:00.000Z';

		await component.ngOnInit();

		expect(component.date).toContain('2020');
		expect(component.date).not.toContain('2023');
		expect(component.date).not.toContain('2026');
	});

	describe('with the edtf-date feature flag enabled', () => {
		beforeEach(() => {
			mockFeatureFlagService.isEnabled.and.callFake(
				(flag: string) => flag === 'edtf-date',
			);
			// The flag is read in the constructor, so the fixture must be rebuilt.
			fixture = TestBed.createComponent(FileListItemComponent);
			component = fixture.componentInstance;
			component.item = buildTestItem();
			component.folderView = '' as any;
		});

		it('should fall back to displayDT when displayTime is missing', () => {
			component.item.displayTime = undefined;
			component.item.displayDT = '2023-01-01T00:00:00.000Z';

			expect(component.startDisplayTime).toBe('2023-01-01T00:00:00.000Z');
		});

		it('should fall back to displayDT when displayTime is null', () => {
			component.item.displayTime = null;
			component.item.displayDT = '2023-01-01T00:00:00.000Z';

			expect(component.startDisplayTime).toBe('2023-01-01T00:00:00.000Z');
		});

		it('should still show the displayTime start date', () => {
			component.item.displayTime = '2020-06-10/2026-06-15';
			component.item.displayDT = '2023-01-01T00:00:00.000Z';

			expect(component.startDisplayTime).toBe('2020-06-10');
		});

		it('should render the public-archive date from the EDTF value', async () => {
			component.item.displayTime = '1985-04';
			component.item.displayDT = '2023-01-01T00:00:00.000Z';

			await component.ngOnInit();

			expect(component.date).toBe('April 1985');
		});

		it('should render the public-archive date from displayDT when there is no EDTF value', async () => {
			component.item.displayTime = undefined;
			component.item.displayDT = '2023-01-01T03:00:00.000Z';

			await component.ngOnInit();

			expect(component.date).toBe('Jan. 1, 2023');
		});

		it('should leave the public-archive date empty when there is neither displayTime nor displayDT', async () => {
			component.item.displayTime = undefined;
			component.item.displayDT = undefined;

			await component.ngOnInit();

			expect(component.date).toBe('');
		});

		it('should pass displayDT on to the date display', () => {
			component.item.displayTime = undefined;
			component.item.displayDT = '2023-01-01T03:00:00.000Z';
			component.item.dataStatus = DataStatus.Full;
			fixture.detectChanges();

			const dateDisplay = fixture.debugElement.query(
				By.directive(EdtfDateDisplayComponent),
			).componentInstance as EdtfDateDisplayComponent;

			expect(dateDisplay.displayDT()).toBe('2023-01-01T03:00:00.000Z');
		});

		it('should never put an unreadable value in the public-archive date', async () => {
			component.item.displayTime = 'XXXX-XX-XX';

			await component.ngOnInit();

			expect(component.date).toBe('Unknown');
			expect(component.date).not.toContain('Invalid');
			expect(component.date).not.toContain('NaN');
		});
	});

	describe('with the edtf-date feature flag disabled', () => {
		it('should keep falling back to displayDT', () => {
			component.item.displayTime = undefined;
			component.item.displayDT = '2023-01-01T00:00:00.000Z';

			expect(component.startDisplayTime).toBe('2023-01-01T00:00:00.000Z');
		});

		it('should not print Invalid Date for an EDTF value it cannot read', async () => {
			component.item.displayTime = '198X';

			await component.ngOnInit();

			expect(component.date).toBe('');
		});
	});

	describe('the processing status in the list view', () => {
		function showRecord(
			recordType: string,
			originalFileType: string,
			accessCopyStatus: GeneratedFileStatus,
		): void {
			Object.assign(component.item, {
				isRecord: true,
				type: recordType,
				FileVOs: [{ format: FileFormat.Original, type: originalFileType }],
				accessCopyStatus,
			});
			fixture.detectChanges();
		}

		function shownProcessingStatus(): string | undefined {
			return fixture.debugElement
				.query(By.css('.processing-status'))
				?.queryAll(By.css('span'))
				.map((span) => span.nativeElement.textContent.trim())
				.join(' ');
		}

		it('shows processing for a document whose copy is being made', () => {
			showRecord(
				'type.record.document',
				'type.file.document.docx',
				GeneratedFileStatus.Processing,
			);

			expect(shownProcessingStatus()).toBe('Stored • Processing...');
		});

		it('shows the failed conversion for a document whose copy failed', () => {
			showRecord(
				'type.record.document',
				'type.file.document.docx',
				GeneratedFileStatus.Failed,
			);

			expect(shownProcessingStatus()).toBe("Couldn't convert");
		});

		it('shows nothing for an MP3, which plays from its original', () => {
			showRecord(
				'type.record.audio',
				'type.file.audio.mp3',
				GeneratedFileStatus.Processing,
			);

			expect(shownProcessingStatus()).toBeUndefined();
		});

		it('shows nothing in the grid view', () => {
			component.folderView = FolderView.Grid;
			component.ngOnChanges();
			showRecord(
				'type.record.document',
				'type.file.document.docx',
				GeneratedFileStatus.Failed,
			);

			expect(shownProcessingStatus()).toBeUndefined();
		});
	});

	describe('the try again button on a failed conversion', () => {
		let requestReprocess: jasmine.Spy;

		beforeEach(() => {
			requestReprocess = TestBed.inject(ApiService).record
				.requestReprocess as jasmine.Spy;
			requestReprocess.calls.reset();
			requestReprocess.and.resolveTo();
			Object.assign(component.item, {
				isRecord: true,
				recordId: 42,
				type: 'type.record.document',
				FileVOs: [
					{ format: FileFormat.Original, type: 'type.file.document.docx' },
				],
				accessCopyStatus: GeneratedFileStatus.Failed,
			});
			fixture.detectChanges();
		});

		function tryAgainButton(): HTMLButtonElement | undefined {
			return fixture.debugElement.query(By.css('.retry-button'))?.nativeElement;
		}

		function shownProcessingStatus(): string {
			return fixture.debugElement
				.query(By.css('.processing-status'))
				.queryAll(By.css('span'))
				.map((span) => span.nativeElement.textContent.trim())
				.join(' ');
		}

		async function clickTryAgain(): Promise<void> {
			tryAgainButton().click();
			await fixture.whenStable();
			fixture.detectChanges();
		}

		it('is shown to someone who can edit the record', () => {
			expect(tryAgainButton().textContent.trim()).toBe('Try again');
		});

		it('is shown to someone who can only view the record', () => {
			component.canEdit = false;
			fixture.detectChanges();

			expect(tryAgainButton().textContent.trim()).toBe('Try again');
		});

		it('is not shown in a public archive', () => {
			component.isPublicArchive = true;
			fixture.detectChanges();

			expect(tryAgainButton()).toBeUndefined();
			expect(shownProcessingStatus()).toBe("Couldn't convert");
		});

		it('is not shown in an unlisted share preview', async () => {
			const router = TestBed.inject(Router);
			(router.routerState.snapshot as any).url = '/share/test';
			spyOn(TestBed.inject(ShareLinksService), 'isUnlistedShare').and.resolveTo(
				true,
			);
			component.ngOnDestroy();
			await component.ngOnInit();
			fixture.detectChanges();

			expect(tryAgainButton()).toBeUndefined();
			expect(shownProcessingStatus()).toBe("Couldn't convert");

			(router.routerState.snapshot as any).url = '/';
		});

		it('asks stela to reprocess the record', async () => {
			await clickTryAgain();

			expect(requestReprocess).toHaveBeenCalledOnceWith(42);
		});

		it('shows the record as processing once clicked', async () => {
			await clickTryAgain();

			expect(tryAgainButton()).toBeUndefined();
			expect(shownProcessingStatus()).toBe('Stored • Processing...');
		});

		it('does not count as a click on the row', async () => {
			const itemClicked = spyOn(component, 'onItemClick');

			await clickTryAgain();

			expect(itemClicked).not.toHaveBeenCalled();
		});

		it('brings the failed state back when the request fails', async () => {
			requestReprocess.and.rejectWith(new Error('stela is down'));

			await clickTryAgain();

			expect(shownProcessingStatus()).toBe("Couldn't convert");
			expect(tryAgainButton()).toBeDefined();
			expect(TestBed.inject(MessageService).showError).toHaveBeenCalled();
		});
	});

	describe('the contact support button on a failed conversion', () => {
		function showFailedRecord(processingRetryAttempts: number): void {
			Object.assign(component.item, {
				isRecord: true,
				recordId: 42,
				type: 'type.record.document',
				FileVOs: [
					{ format: FileFormat.Original, type: 'type.file.document.docx' },
				],
				accessCopyStatus: GeneratedFileStatus.Failed,
				processingRetryAttempts,
			});
			fixture.detectChanges();
		}

		function contactSupportLink(): HTMLAnchorElement | undefined {
			return fixture.debugElement.query(By.css('.contact-support-link'))
				?.nativeElement;
		}

		function tryAgainButton(): HTMLButtonElement | undefined {
			return fixture.debugElement.query(By.css('.retry-button'))?.nativeElement;
		}

		function shownProcessingStatus(): string {
			return fixture.debugElement
				.query(By.css('.processing-status'))
				.queryAll(By.css('span'))
				.map((span) => span.nativeElement.textContent.trim())
				.join(' ');
		}

		it('is not shown before the record was retried', () => {
			showFailedRecord(0);

			expect(contactSupportLink()).toBeUndefined();
			expect(shownProcessingStatus()).toBe("Couldn't convert");
		});

		it('is shown next to try again once a retry still failed', () => {
			showFailedRecord(1);

			expect(contactSupportLink().textContent.trim()).toBe('Contact support');
			expect(tryAgainButton().textContent.trim()).toBe('Try again');
			expect(shownProcessingStatus()).toBe("Still couldn't convert");
		});

		it('is not offered in a public archive, even after a retry', () => {
			component.isPublicArchive = true;
			showFailedRecord(1);

			expect(contactSupportLink()).toBeUndefined();
			expect(shownProcessingStatus()).toBe("Couldn't convert");
		});

		it('does not open the row when the support link is clicked', () => {
			showFailedRecord(1);
			const itemClicked = spyOn(component, 'onItemClick');
			const contactSupportClick = new MouseEvent('click', {
				bubbles: true,
				cancelable: true,
			});
			contactSupportClick.preventDefault();

			contactSupportLink().dispatchEvent(contactSupportClick);

			expect(itemClicked).not.toHaveBeenCalled();
		});
	});
});
