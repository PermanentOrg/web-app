import { CUSTOM_ELEMENTS_SCHEMA, Pipe, PipeTransform } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { DataService } from '@shared/services/data/data.service';
import { EditService } from '@core/services/edit/edit.service';
import { AccountService } from '@shared/services/account/account.service';
import { ArchiveVO, FolderVO, RecordVO } from '@models/index';
import { FileFormat, PermanentFile } from '@models/file-vo';
import { GetThumbnailPipe } from '@shared/pipes/get-thumbnail.pipe';
import { BehaviorSubject, Subject } from 'rxjs';
import { DateTimeModel } from '@shared/services/edtf-service/edtf.service';
import { MessageService } from '@shared/services/message/message.service';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import { EdtfService } from '@shared/services/edtf-service/edtf.service';
import { EditDateTimeModalService } from '../edit-date-time-modal/edit-date-time-modal.service';
import { SidebarComponent } from './sidebar.component';

@Pipe({ name: 'prTooltip', standalone: false })
class MockPrTooltipPipe implements PipeTransform {
	transform(value: any): any {
		return value;
	}
}

@Pipe({ name: 'prConstants', standalone: false })
class MockPrConstantsPipe implements PipeTransform {
	transform(value: any): any {
		return value;
	}
}

@Pipe({ name: 'getAltText', standalone: false })
class MockGetAltTextPipe implements PipeTransform {
	transform(value: any): string {
		return value?.displayName || '';
	}
}

@Pipe({ name: 'prDate', standalone: false })
class MockPrDatePipe implements PipeTransform {
	transform(value: any): string {
		return value?.toString() || '';
	}
}

@Pipe({ name: 'asRecord', standalone: false })
class MockAsRecordPipe implements PipeTransform {
	transform(value: any): any {
		return value;
	}
}

@Pipe({ name: 'asFolder', standalone: false })
class MockAsFolderPipe implements PipeTransform {
	transform(value: any): any {
		return value;
	}
}

@Pipe({ name: 'dsFileSize', standalone: false })
class MockDsFileSizePipe implements PipeTransform {
	transform(value: any): string {
		return value?.toString() || '';
	}
}

@Pipe({ name: 'folderContents', standalone: false })
class MockFolderContentsPipe implements PipeTransform {
	transform(value: any): string {
		return '';
	}
}

@Pipe({ name: 'isPublicItem', standalone: false })
class MockIsPublicItemPipe implements PipeTransform {
	transform(value: any): boolean {
		return false;
	}
}

@Pipe({ name: 'originalFileExtension', standalone: false })
class MockOriginalFileExtensionPipe implements PipeTransform {
	transform(value: any): string {
		return '';
	}
}

@Pipe({ name: 'selectedItem', standalone: false })
class MockSelectedItemPipe implements PipeTransform {
	transform(value: any): any {
		return value;
	}
}

let selectedItemsSubject: BehaviorSubject<Set<any>>;

const mockDataService = {
	selectedItems$: () => selectedItemsSubject.asObservable(),
	fetchFullItems: (_: any) => {},
	currentFolder: {
		type: 'folder',
	},
};

const mockEditService = {
	openLocationDialog: (_: any) => {},
	openCoordinateDialog: (_: any) => {},
	saveItemCoordinates: async (_item: any, _coordinates: any) => true,
	saveGooglePlace: async (_item: any, _placeId: any) => null,
	saveItemVoProperty: (_item: any, _prop: any, _value: any) => {},
	saveItemVoProperties: (_item: any, _changes: any, _whitelist: any) => {},
};

let closedSubject: Subject<DateTimeModel | undefined>;

const mockModalService = {
	open: (_data: DateTimeModel) => ({
		closed: closedSubject.asObservable(),
	}),
};

class MockAccountService {
	getArchive() {
		return new ArchiveVO({});
	}
	checkMinimumArchiveAccess() {
		return true;
	}
	checkMinimumAccess() {
		return true;
	}
	canShareItem() {
		return true;
	}
}

const mockFeatureFlagService = {
	isEnabled: (_flag: string) => false,
};

describe('SidebarComponent', () => {
	let component: SidebarComponent;
	let fixture: ComponentFixture<SidebarComponent>;

	beforeEach(async () => {
		closedSubject = new Subject<DateTimeModel | undefined>();

		selectedItemsSubject = new BehaviorSubject<Set<any>>(
			new Set([
				new RecordVO({
					accessRole: 'access.role.owner',
				}),
			]),
		);

		await TestBed.configureTestingModule({
			declarations: [
				SidebarComponent,
				MockPrTooltipPipe,
				MockPrConstantsPipe,
				MockGetAltTextPipe,
				MockPrDatePipe,
				MockAsRecordPipe,
				MockAsFolderPipe,
				MockDsFileSizePipe,
				MockFolderContentsPipe,
				MockIsPublicItemPipe,
				MockOriginalFileExtensionPipe,
				MockSelectedItemPipe,
				GetThumbnailPipe,
			],
			providers: [
				{
					provide: DataService,
					useValue: mockDataService,
				},
				{
					provide: EditService,
					useValue: mockEditService,
				},
				{
					provide: AccountService,
					useClass: MockAccountService,
				},
				{
					provide: EditDateTimeModalService,
					useValue: mockModalService,
				},
				{
					provide: MessageService,
					useValue: {
						showError: () => {},
						showMessage: () => {},
					},
				},
				{
					provide: FeatureFlagService,
					useValue: mockFeatureFlagService,
				},
			],
			schemas: [CUSTOM_ELEMENTS_SCHEMA],
		}).compileComponents();

		fixture = TestBed.createComponent(SidebarComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it('should create', () => {
		expect(component).toBeTruthy();
	});

	it('should set currentTab correctly when setCurrentTab is called', () => {
		component.setCurrentTab('info');
		fixture.detectChanges();

		expect(component.currentTab).toBe('info');

		component.isRootFolder = false;
		component.isPublicItem = false;
		component.setCurrentTab('sharing');
		fixture.detectChanges();

		expect(component.currentTab).toBe('sharing');
	});

	it('should open the location dialog when the location section asks', () => {
		const editService = TestBed.inject(EditService);
		spyOn(editService, 'openLocationDialog');

		component.selectedItem = new RecordVO({});

		component.onLocationClick();

		expect(editService.openLocationDialog).toHaveBeenCalledWith(
			component.selectedItem,
		);
	});

	it('should save coordinates typed into the sidebar', async () => {
		const editService = TestBed.inject(EditService);
		spyOn(editService, 'saveItemCoordinates').and.resolveTo();
		const coordinates = { latitude: 38.70786, longitude: -9.400139 };

		component.selectedItem = new RecordVO({});

		await component.onCoordinatesChange(coordinates);

		expect(editService.saveItemCoordinates).toHaveBeenCalledWith(
			component.selectedItem,
			coordinates,
		);
	});

	it('should save the place chosen in the place search', async () => {
		const editService = TestBed.inject(EditService);
		spyOn(editService, 'saveGooglePlace').and.resolveTo();

		component.selectedItem = new RecordVO({});

		await component.onPlaceSuggestionChosen({
			placeId: 'westin-houston',
			name: 'The Westin Houston Downtown',
			address: '1520 Texas Ave, Houston, TX 77002, United States',
		});

		expect(editService.saveGooglePlace).toHaveBeenCalledWith(
			component.selectedItem,
			'westin-houston',
		);
	});

	describe('suggested coordinates', () => {
		const WESTIN_HOUSTON_COORDINATES = {
			latitude: 29.7572,
			longitude: -95.3573,
		};
		const WESTIN_HOUSTON = {
			placeId: 'westin-houston',
			name: 'The Westin Houston Downtown',
			address: '1520 Texas Ave, Houston, TX 77002, United States',
		};
		let editService: EditService;
		let record: RecordVO;

		const pickTheWestin = async (): Promise<void> => {
			await component.onPlaceSuggestionChosen(WESTIN_HOUSTON);
		};

		beforeEach(() => {
			editService = TestBed.inject(EditService);
			spyOn(editService, 'saveGooglePlace').and.resolveTo(
				WESTIN_HOUSTON_COORDINATES,
			);
			record = new RecordVO({ recordId: 1 });
			selectedItemsSubject.next(new Set([record]));
		});

		it('should suggest the coordinates of the chosen place', async () => {
			await pickTheWestin();

			expect(component.coordinatesSuggestion).toEqual({
				item: record,
				coordinates: WESTIN_HOUSTON_COORDINATES,
			});
		});

		it('should suggest nothing when the place brings no coordinates', async () => {
			(editService.saveGooglePlace as jasmine.Spy).and.resolveTo(null);

			await pickTheWestin();

			expect(component.coordinatesSuggestion).toBeNull();
		});

		it('should not suggest on another item selected while the place saved', async () => {
			const placeSave = Promise.withResolvers<unknown>();
			(editService.saveGooglePlace as jasmine.Spy).and.returnValue(
				placeSave.promise,
			);
			const choosing = pickTheWestin();

			selectedItemsSubject.next(new Set([new RecordVO({ recordId: 2 })]));
			placeSave.resolve(WESTIN_HOUSTON_COORDINATES);
			await choosing;

			expect(component.coordinatesSuggestion).toBeNull();
		});

		it('should drop the suggestion when another item is selected', async () => {
			await pickTheWestin();

			selectedItemsSubject.next(new Set([new RecordVO({ recordId: 2 })]));

			expect(component.coordinatesSuggestion).toBeNull();
		});

		it('should keep the suggestion when the same item is selected again', async () => {
			await pickTheWestin();

			selectedItemsSubject.next(new Set([record]));

			expect(component.coordinatesSuggestion).not.toBeNull();
		});

		it('should save accepted coordinates and stop suggesting them', async () => {
			spyOn(editService, 'saveItemCoordinates').and.resolveTo(true);
			await pickTheWestin();

			await component.onSuggestedCoordinatesAccepted();

			expect(editService.saveItemCoordinates).toHaveBeenCalledWith(
				record,
				WESTIN_HOUSTON_COORDINATES,
			);

			expect(component.coordinatesSuggestion).toBeNull();
		});

		it('should offer the suggestion again when it fails to save', async () => {
			spyOn(editService, 'saveItemCoordinates').and.resolveTo(false);
			await pickTheWestin();

			await component.onSuggestedCoordinatesAccepted();

			expect(component.coordinatesSuggestion?.coordinates).toEqual(
				WESTIN_HOUSTON_COORDINATES,
			);
		});

		it('should save nothing when the suggestion is dismissed', async () => {
			spyOn(editService, 'saveItemCoordinates');
			await pickTheWestin();

			component.onSuggestedCoordinatesDismissed();

			expect(component.coordinatesSuggestion).toBeNull();
			expect(editService.saveItemCoordinates).not.toHaveBeenCalled();
		});

		it('should drop the suggestion once coordinates are typed in', async () => {
			await pickTheWestin();

			await component.onCoordinatesChange({ latitude: 38.78, longitude: -9.5 });

			expect(component.coordinatesSuggestion).toBeNull();
		});
	});

	it('should open the coordinate dialog when the map is asked for', () => {
		const editService = TestBed.inject(EditService);
		spyOn(editService, 'openCoordinateDialog');

		component.selectedItem = new RecordVO({});

		component.onCoordinatesMapRequested();

		expect(editService.openCoordinateDialog).toHaveBeenCalledWith(
			component.selectedItem,
		);
	});

	it('should correctly update canEdit and canShare when checkPermissions is called', () => {
		component.selectedItem = new RecordVO({
			accessRole: 'access.role.editor',
		});
		component.selectedItems = [component.selectedItem];
		component.isRootFolder = false;
		component.isPublicItem = false;

		component.checkPermissions();

		expect(component.canEdit).toBe(true);
		expect(component.canShare).toBe(true);

		component.selectedItem = new RecordVO({
			accessRole: 'access.role.viewer',
		});
		component.selectedItems = [component.selectedItem];
		component.isRootFolder = false;
		component.isPublicItem = false;

		component.checkPermissions();

		expect(component.canEdit).toBe(false);
		expect(component.canShare).toBe(true);
	});

	it('should let a manager share the selected item', () => {
		const canShareItemSpy = spyOn(
			TestBed.inject(AccountService),
			'canShareItem',
		).and.callThrough();
		component.selectedItem = new RecordVO({
			accessRole: 'access.role.manager',
		});
		component.selectedItems = [component.selectedItem];
		component.isRootFolder = false;
		component.isPublicItem = false;

		component.checkPermissions();

		expect(canShareItemSpy).toHaveBeenCalledWith('access.role.manager');
		expect(component.canShare).toBe(true);
	});

	it('should not let the account share when it cannot share the selected item', () => {
		spyOn(TestBed.inject(AccountService), 'canShareItem').and.returnValue(
			false,
		);
		component.selectedItem = new RecordVO({
			accessRole: 'access.role.curator',
		});
		component.selectedItems = [component.selectedItem];
		component.isRootFolder = false;
		component.isPublicItem = false;

		component.checkPermissions();

		expect(component.canShare).toBe(false);
	});

	it('should prefer displayTime over displayDT when both are set', () => {
		component.selectedItem = new RecordVO({
			accessRole: 'access.role.owner',
			displayTime: '1985-05-20',
			displayDT: '1985-05-20T00:00:00',
		});

		const displayValue =
			component.selectedItem.displayTime || component.selectedItem.displayDT;

		expect(displayValue).toBe('1985-05-20');
	});

	it('should fall back to displayDT when displayTime is not set', () => {
		component.selectedItem = new RecordVO({
			accessRole: 'access.role.owner',
			displayDT: '2024-01-01T00:00:00',
		});

		const displayValue =
			component.selectedItem.displayTime || component.selectedItem.displayDT;

		expect(displayValue).toBe('2024-01-01T00:00:00.000Z');
	});

	describe('edtf-date feature flag', () => {
		it('should set showEdtfDatePicker to false when edtf-date flag is disabled', () => {
			expect(component.showEdtfDatePicker).toBe(false);
		});

		it('should set showEdtfDatePicker to true when edtf-date flag is enabled', () => {
			spyOn(mockFeatureFlagService, 'isEnabled').and.callFake(
				(flag: string) => flag === 'edtf-date',
			);

			const enabledFixture = TestBed.createComponent(SidebarComponent);
			enabledFixture.detectChanges();

			expect(enabledFixture.componentInstance.showEdtfDatePicker).toBe(true);
		});
	});

	describe('uncertain-locations feature flag', () => {
		it('should set showUncertainLocations to false when the flag is disabled', () => {
			expect(component.showUncertainLocations).toBe(false);
		});

		it('should set showUncertainLocations to true when the flag is enabled', () => {
			spyOn(mockFeatureFlagService, 'isEnabled').and.callFake(
				(flag: string) => flag === 'uncertain-locations',
			);

			const enabledFixture = TestBed.createComponent(SidebarComponent);
			enabledFixture.detectChanges();

			expect(enabledFixture.componentInstance.showUncertainLocations).toBe(
				true,
			);
		});
	});

	describe('original file extension', () => {
		const originalFile = (type: string): PermanentFile => ({
			fileId: 0,
			fileURL: '',
			downloadURL: '',
			size: 0,
			format: FileFormat.Original,
			type,
		});

		const selectRecord = async (record: RecordVO) => {
			selectedItemsSubject.next(new Set([record]));
			await fixture.whenStable();
		};

		it('should show the extension of the original file', async () => {
			const record = new RecordVO({});
			record.FileVOs = [originalFile('type.image.tiff')];

			await selectRecord(record);

			expect(component.originalFileExtension).toBe('tiff');
		});

		it('should fall back to the upload filename for an unknown file type', async () => {
			const record = new RecordVO({ uploadFileName: 'scan.pages' });
			record.FileVOs = [originalFile('type.file.unknown.null')];

			await selectRecord(record);

			expect(component.originalFileExtension).toBe('pages');
		});
	});

	it('should hide the original format for folders', () => {
		component.isRecord = false;

		fixture.detectChanges();

		const unknownTypeContainer =
			fixture.nativeElement.querySelector('.unknown');

		expect(unknownTypeContainer).toBeFalsy();
	});

	describe('displayTime getter', () => {
		it('should return empty string when selectedItem is null', () => {
			component.selectedItem = null;

			expect(component.displayTime).toBe('');
		});

		it('should return displayDT when displayTime property does not exist', () => {
			component.selectedItem = new RecordVO({
				displayDT: '1985-05-20T00:00:00Z',
			});

			expect(component.displayTime).toBe('1985-05-20T00:00:00Z');
		});

		it('should parse start date from EDTF interval', () => {
			const item = new RecordVO({ displayTime: '1985-05-20/1990-06-15' });
			component.selectedItem = item;

			expect(component.displayTime).toBe('1985-05-20');
		});

		it('should return full displayTime when no interval separator', () => {
			const item = new RecordVO({ displayTime: '1985-05-20' });
			component.selectedItem = item;

			expect(component.displayTime).toBe('1985-05-20');
		});
	});

	describe('displayEndTime getter', () => {
		it('should return displayEndDT when displayTime property does not exist', () => {
			component.selectedItem = new RecordVO({
				displayEndDT: '1990-06-15T00:00:00Z',
			});

			expect(component.displayEndTime).toBe('1990-06-15T00:00:00Z');
		});

		it('should parse end date from EDTF interval', () => {
			const item = new RecordVO({ displayTime: '1985-05-20/1990-06-15' });
			component.selectedItem = item;

			expect(component.displayEndTime).toBe('1990-06-15');
		});

		it('should return empty string when displayTime has no interval', () => {
			const item = new RecordVO({ displayTime: '1985-05-20' });
			component.selectedItem = item;

			expect(component.displayEndTime).toBe('');
		});

		it('should return empty string when displayTime interval has no end date', () => {
			const item = new RecordVO({ displayTime: '1985-05-20/' });
			component.selectedItem = item;

			expect(component.displayEndTime).toBe('');
		});
	});

	describe('onDateEditing', () => {
		let saveItemVoPropertySpy: jasmine.Spy;

		beforeEach(() => {
			saveItemVoPropertySpy = spyOn(mockEditService, 'saveItemVoProperty');
		});

		it('should build EDTF interval when setting start date and end date exists', async () => {
			const item = new RecordVO({ displayTime: '1985-05-20/1990-06-15' });
			component.selectedItem = item;

			await component.onDateEditing('start', '2000-01-01');

			expect(saveItemVoPropertySpy).toHaveBeenCalledWith(
				item,
				'displayTime',
				'2000-01-01/1990-06-15',
			);
		});

		it('should build EDTF interval when setting end date and start date exists', async () => {
			const item = new RecordVO({ displayTime: '1985-05-20' });
			component.selectedItem = item;

			await component.onDateEditing('end', '2025-12-31');

			expect(saveItemVoPropertySpy).toHaveBeenCalledWith(
				item,
				'displayTime',
				'1985-05-20/2025-12-31',
			);
		});

		it('should set only start date when no end date is provided', async () => {
			const item = new RecordVO({ displayTime: '1985-05-20' });
			component.selectedItem = item;

			await component.onDateEditing('start', '2000-01-01');

			expect(saveItemVoPropertySpy).toHaveBeenCalledWith(
				item,
				'displayTime',
				'2000-01-01',
			);
		});

		it('should set displayTime to null when start date is cleared', async () => {
			const item = new RecordVO({ displayTime: '1985-05-20/1990-06-15' });
			component.selectedItem = item;

			await component.onDateEditing('start', '');

			expect(saveItemVoPropertySpy).toHaveBeenCalledWith(
				item,
				'displayTime',
				null,
			);
		});

		it('should not call saveItemVoProperty when selectedItem is null', async () => {
			component.selectedItem = null;

			await component.onDateEditing('start', '2000-01-01');

			expect(saveItemVoPropertySpy).not.toHaveBeenCalled();
		});
	});

	describe('displayTimeObject', () => {
		beforeEach(() => {
			component.showEdtfDatePicker = true;
		});

		it('should keep a stable reference across reads instead of creating a new object each time', async () => {
			component.selectedItem = new RecordVO({ displayTime: '1985-05-20' });

			await component.onDateSaved({
				date: { year: '1985', month: '05', day: '20' },
				time: { format: 'am' },
			});

			const firstRead = component.displayTimeObject;
			const secondRead = component.displayTimeObject;

			expect(firstRead).not.toBeNull();
			expect(secondRead).toBe(firstRead);
		});

		it('should recompute the display time object when a new date is saved', async () => {
			const editService = TestBed.inject(EditService);
			spyOn(editService, 'saveItemVoProperties').and.callFake(
				async (item: any, changes: any) => {
					Object.assign(item, changes);
				},
			);

			component.selectedItem = new RecordVO({ displayTime: '1985-05-20' });

			await component.onDateSaved({
				date: { year: '1990', month: '06', day: '15' },
				time: { format: 'am' },
			});

			expect(component.displayTimeObject?.date.year).toBe('1990');
		});

		it('should null the display time object and show one error when parsing fails', async () => {
			const messageService = TestBed.inject(MessageService);
			const showErrorSpy = spyOn(messageService, 'showError');
			const edtfService = TestBed.inject(EdtfService);
			spyOn(edtfService, 'toDateTimeModel').and.throwError('bad date');

			component.selectedItem = new RecordVO({ displayTime: 'not-a-date' });

			await component.onDateSaved({
				date: { year: '1990', month: '06', day: '15' },
				time: { format: 'am' },
			});

			expect(component.displayTimeObject).toBeNull();
			expect(showErrorSpy).toHaveBeenCalledTimes(1);
		});

		it('should recompute the display time object when saving an invalid date fails, so the picker re-syncs to the stored value', async () => {
			const messageService = TestBed.inject(MessageService);
			const showErrorSpy = spyOn(messageService, 'showError');
			const edtfService = TestBed.inject(EdtfService);
			spyOn(edtfService, 'toEdtfDate').and.throwError('invalid date');

			component.selectedItem = new RecordVO({ displayTime: '1985-05-20' });

			await component.onDateSaved({
				date: { year: 'not-a-year' } as never,
				time: { format: 'am' },
			});

			expect(showErrorSpy).toHaveBeenCalledTimes(1);
			expect(component.displayTimeObject?.date.year).toBe('1985');
		});
	});

	describe('saveDisplayTime null handling', () => {
		let saveItemVoPropertiesSpy: jasmine.Spy;

		beforeEach(() => {
			saveItemVoPropertiesSpy = spyOn(
				mockEditService,
				'saveItemVoProperties',
			).and.callFake(async (item: any, changes: any) => {
				Object.assign(item, changes);
			});
		});

		it('should save null when the date is cleared to empty', async () => {
			component.selectedItem = new RecordVO({ displayTime: '1985-05-20' });

			await component.onDateSaved({
				date: { year: '', month: '', day: '' },
				time: { format: 'am' },
			});

			expect(saveItemVoPropertiesSpy).toHaveBeenCalledWith(
				component.selectedItem,
				jasmine.objectContaining({ displayTime: null }),
				['displayTime'],
			);
		});

		it('should save the EDTF string unchanged for a non-empty date', async () => {
			component.selectedItem = new RecordVO({ displayTime: '1985-05-20' });

			await component.onDateSaved({
				date: { year: '1990', month: '06', day: '15' },
				time: { format: 'am' },
			});

			expect(saveItemVoPropertiesSpy).toHaveBeenCalledWith(
				component.selectedItem,
				jasmine.objectContaining({ displayTime: '1990-06-15' }),
				['displayTime'],
			);
		});
	});

	describe('updateDisplayTimeObject', () => {
		beforeEach(() => {
			component.showEdtfDatePicker = true;
		});

		it('should fall back to the displayDT date and time, without a zone, when displayTime is null', () => {
			component.selectedItem = new RecordVO({
				displayTime: null,
				displayDT: '1985-05-20T15:00:00Z',
				timezone: 'America/New_York',
			});

			(component as any).updateDisplayTimeObject();

			expect(component.displayTimeObject.date).toEqual({
				year: '1985',
				month: '05',
				day: '20',
			});

			expect(component.displayTimeObject.time.hours).toBe('03');
			expect(component.displayTimeObject.time.format).toBe('pm');
			expect(component.displayTimeObject.time.timezoneId).toBeUndefined();
		});

		it('should prefer displayTime over displayDT', () => {
			component.selectedItem = new RecordVO({
				displayTime: '1990-06-15',
				displayDT: '1985-05-20T15:00:00Z',
			});

			(component as any).updateDisplayTimeObject();

			expect(component.displayTimeObject.date.year).toBe('1990');
		});

		it('should leave the display time object alone when the edtf-date flag is off', () => {
			component.showEdtfDatePicker = false;
			component.selectedItem = new RecordVO({
				displayDT: '1985-05-20T15:00:00Z',
			});

			(component as any).updateDisplayTimeObject();

			expect(component.displayTimeObject).toBeNull();
		});
	});

	describe('onDateMoreOptions', () => {
		it('should open the edit date time modal with provided data', () => {
			const openSpy = spyOn(mockModalService, 'open').and.callThrough();

			const modalData: DateTimeModel = {
				date: { year: '1985', month: '05', day: '' },
				time: {
					hours: '',
					minutes: '',
					seconds: '',
					format: 'am',
				},
			};

			component.onDateMoreOptions(modalData);

			expect(openSpy).toHaveBeenCalledWith(modalData);
		});

		it('should save displayTime when modal returns a result', () => {
			const saveSpy = spyOn(
				mockEditService,
				'saveItemVoProperties',
			).and.callThrough();

			const modalData: DateTimeModel = {
				date: { year: '1985', month: '05', day: '' },
				time: {
					hours: '',
					minutes: '',
					seconds: '',
					format: 'am',
				},
			};

			component.onDateMoreOptions(modalData);

			closedSubject.next({
				date: { year: '2000', month: '03', day: '15' },
				time: {
					hours: '10',
					minutes: '30',
					seconds: '00',
					format: 'am',
				},
			});

			expect(saveSpy).toHaveBeenCalledWith(
				component.selectedItem,
				jasmine.objectContaining({ displayTime: jasmine.any(String) }),
				['displayTime'],
			);
		});

		it('should refresh the cached display time after saving from the modal', async () => {
			component.showEdtfDatePicker = true;
			spyOn(mockEditService, 'saveItemVoProperties').and.callFake(
				async (item: any, changes: any) => {
					Object.assign(item, changes);
				},
			);

			component.selectedItem = new RecordVO({ displayTime: '1985-05-20' });

			component.onDateMoreOptions({
				date: { year: '1985', month: '05', day: '20' },
				time: { format: 'am' },
			} as DateTimeModel);

			closedSubject.next({
				date: { year: '2000', month: '03', day: '15' },
				time: { format: 'am' },
			} as DateTimeModel);
			await fixture.whenStable();

			expect(component.displayTimeObject?.date.year).toBe('2000');
		});

		it('should not save when the modal closes after the sidebar is destroyed', () => {
			const saveSpy = spyOn(mockEditService, 'saveItemVoProperties');

			const modalData: DateTimeModel = {
				date: { year: '1985', month: '05', day: '' },
				time: {
					hours: '',
					minutes: '',
					seconds: '',
					format: 'am',
				},
			};

			component.onDateMoreOptions(modalData);
			component.ngOnDestroy();

			closedSubject.next({
				date: { year: '2000', month: '03', day: '15' },
				time: {
					hours: '',
					minutes: '',
					seconds: '',
					format: 'am',
				},
			});

			expect(saveSpy).not.toHaveBeenCalled();
		});

		it('should not save when modal is dismissed', () => {
			const saveSpy = spyOn(
				mockEditService,
				'saveItemVoProperties',
			).and.callThrough();

			const modalData: DateTimeModel = {
				date: { year: '1985', month: '05', day: '' },
				time: {
					hours: '',
					minutes: '',
					seconds: '',
					format: 'am',
				},
			};

			component.onDateMoreOptions(modalData);
			closedSubject.next(undefined);

			expect(saveSpy).not.toHaveBeenCalled();
		});
	});

	describe('current folder full-data fetch', () => {
		const originalCurrentFolder = mockDataService.currentFolder;
		let fetchFullItemsSpy: jasmine.Spy;

		beforeEach(() => {
			fetchFullItemsSpy = spyOn(mockDataService, 'fetchFullItems');
		});

		afterEach(() => {
			mockDataService.currentFolder = originalCurrentFolder;
		});

		it('should not fetch a synthetic root folder that has no folderId', async () => {
			mockDataService.currentFolder = new FolderVO({
				displayName: 'Shares',
				pathAsText: ['Shares'],
				type: 'type.folder.root.share',
				ChildItemVOs: [],
			});

			selectedItemsSubject.next(new Set());
			await fixture.whenStable();

			expect(fetchFullItemsSpy).not.toHaveBeenCalled();
		});

		it('should fetch the current folder when it has a folderId and no displayTime', async () => {
			mockDataService.currentFolder = new FolderVO({
				folderId: 42,
				type: 'type.folder.private',
			});

			selectedItemsSubject.next(new Set());
			await fixture.whenStable();

			expect(fetchFullItemsSpy).toHaveBeenCalledWith([
				mockDataService.currentFolder,
			]);
		});
	});
});
