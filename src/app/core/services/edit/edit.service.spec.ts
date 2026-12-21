import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import * as Testing from '@root/test/testbedConfig';
import { cloneDeep } from 'lodash';
import { EditService } from '@core/services/edit/edit.service';
import { ApiService } from '@shared/services/api/api.service';
import { NgbTooltipModule } from '@ng-bootstrap/ng-bootstrap';
import { ArchiveVO, FolderVO, LocnVOData, RecordVO } from '@models/index';
import { AccountService } from '@shared/services/account/account.service';
import { RecordRepo } from '@shared/services/api/record.repo';
import { FolderRepo } from '@shared/services/api/folder.repo';
import { MessageService } from '@shared/services/message/message.service';
import { DataService } from '@shared/services/data/data.service';
import { ShareLinksApiService } from '@root/app/share-links/services/share-links-api.service';
import { ShareLink } from '@root/app/share-links/models/share-link';
import { DeviceService } from '@shared/services/device/device.service';
import { DialogCdkService } from '@root/app/dialog-cdk/dialog-cdk.service';
import { SharingComponent } from '@fileBrowser/components/sharing/sharing.component';
import { SharingDialogComponent } from '@fileBrowser/components/sharing-dialog/sharing-dialog.component';
import { LocationPickerComponent } from '@fileBrowser/components/location-picker/location-picker.component';
import { UncertainLocationPickerComponent } from '@fileBrowser/components/uncertain-location-picker/uncertain-location-picker.component';
import { CoordinatePickerComponent } from '@fileBrowser/components/coordinate-picker/coordinate-picker.component';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import { GooglePlacesService } from '@shared/services/google-places/google-places.service';
import { FolderPickerService } from '../folder-picker/folder-picker.service';

const mockDataService = {
	refreshCurrentFolder: async () => await Promise.resolve(),
	downloadFile: async () => await Promise.resolve(),
	hideItemsInCurrentFolder: (items) => {},
	itemUnshared: (item) => {},
};

describe('EditService', () => {
	let service: EditService;
	let apiService: jasmine.SpyObj<ApiService>;
	let accountService: jasmine.SpyObj<AccountService>;
	let shareLinksApiService: jasmine.SpyObj<ShareLinksApiService>;
	let deviceService: jasmine.SpyObj<DeviceService>;
	let dialogService: jasmine.SpyObj<DialogCdkService>;
	let featureFlagService: jasmine.SpyObj<FeatureFlagService>;
	let googlePlacesService: jasmine.SpyObj<GooglePlacesService>;

	beforeEach(() => {
		apiService = jasmine.createSpyObj('ApiService', [
			'record',
			'folder',
			'share',
		]);
		apiService.record = {
			update: jasmine.createSpy('update'),
			updateStelaRecord: jasmine.createSpy('updateStelaRecord'),
			updateStelaRecordLocation: jasmine.createSpy('updateStelaRecordLocation'),
			get: jasmine.createSpy('get'),
			getRecordShareLink: jasmine.createSpy('getRecordShareLink'),
		} as unknown as RecordRepo;
		apiService.folder = {
			getFolderShareLink: jasmine.createSpy('getFolderShareLink'),
			update: jasmine.createSpy('update'),
			updateStelaFolder: jasmine.createSpy('updateStelaFolder'),
			updateStelaFolderLocation: jasmine.createSpy('updateStelaFolderLocation'),
			getStelaFolderVOs: jasmine.createSpy('getStelaFolderVOs'),
		} as unknown as FolderRepo;
		apiService.share = {
			getShareLink: jasmine.createSpy('getShareLink'),
		} as any;

		accountService = jasmine.createSpyObj('AccountService', ['getArchive']);
		accountService.getArchive.and.returnValue(
			new ArchiveVO({ archiveId: 123 }),
		);

		shareLinksApiService = jasmine.createSpyObj('ShareLinksApiService', [
			'generateShareLink',
			'getShareLinksById',
			'updateShareLink',
			'deleteShareLink',
		]);

		deviceService = jasmine.createSpyObj('DeviceService', ['isMobile']);
		dialogService = jasmine.createSpyObj('DialogCdkService', ['open']);
		dialogService.open.and.returnValue({ closed: of(undefined) } as any);
		featureFlagService = jasmine.createSpyObj('FeatureFlagService', [
			'isEnabled',
		]);
		featureFlagService.isEnabled.and.returnValue(false);
		googlePlacesService = jasmine.createSpyObj('GooglePlacesService', [
			'getPlaceDetails',
		]);

		const config = cloneDeep(Testing.BASE_TEST_CONFIG);
		config.imports.push(NgbTooltipModule);
		TestBed.configureTestingModule({
			providers: [
				EditService,
				MessageService,
				FolderPickerService,
				{ provide: DataService, useValue: mockDataService },
				{ provide: ApiService, useValue: apiService },
				{ provide: AccountService, useValue: accountService },
				{ provide: ShareLinksApiService, useValue: shareLinksApiService },
				{ provide: DeviceService, useValue: deviceService },
				{ provide: DialogCdkService, useValue: dialogService },
				{ provide: FeatureFlagService, useValue: featureFlagService },
				{ provide: GooglePlacesService, useValue: googlePlacesService },
			],
		});

		service = TestBed.inject(EditService);
	});

	it('should be created', () => {
		const service = TestBed.inject(EditService);

		expect(service).toBeTruthy();
	});

	it('should call update when there are records', async () => {
		const record = new RecordVO({ recordId: 1, displayName: 'Test' });
		const mockRecords = [record];
		const updatedRecord = new RecordVO({
			recordId: 1,
			updatedDT: '2024-03-03',
		});
		const mockResponse = {
			getRecordVOs: () => [updatedRecord],
		};
		(apiService.record.update as jasmine.Spy).and.returnValue(
			Promise.resolve([{ updatedDT: '2024-03-03' }]),
		);
		(apiService.record.get as jasmine.Spy).and.returnValue(
			Promise.resolve(mockResponse),
		);
		await service.updateItems(mockRecords);

		expect(apiService.record.update).toHaveBeenCalledWith(mockRecords, 123);
		expect(apiService.record.get).toHaveBeenCalledWith(mockRecords);
	});

	it('should handle empty records array and not call update', async () => {
		const mockRecords: RecordVO[] = [];

		await service.updateItems(mockRecords);

		expect(apiService.record.update).not.toHaveBeenCalled();
	});

	it('should call updateStelaRecord when recordKey is displayTime', async () => {
		const record = new RecordVO({
			recordId: 1,
			displayTime: '2024-01-01',
		});
		const updatedRecord = new RecordVO({
			recordId: 1,
			updatedDT: '2024-03-03',
			displayTime: '2024-01-01',
		});
		const mockResponse = {
			getRecordVO: () => updatedRecord,
			getRecordVOs: () => [updatedRecord],
		};
		(apiService.record.updateStelaRecord as jasmine.Spy).and.returnValue(
			Promise.resolve(mockResponse),
		);
		(apiService.record.get as jasmine.Spy).and.returnValue(
			Promise.resolve(mockResponse),
		);

		await service.updateItems([record], ['displayTime']);

		expect(apiService.record.updateStelaRecord).toHaveBeenCalledWith(record);
		expect(apiService.record.update).not.toHaveBeenCalled();
		expect(apiService.record.get).toHaveBeenCalledWith([record]);
	});

	it('should not call updateStelaRecord when recordKey does not contain displayTime', async () => {
		const record = new RecordVO({ recordId: 1, displayName: 'Test' });
		const updatedRecord = new RecordVO({
			recordId: 1,
			updatedDT: '2024-03-03',
		});
		const mockResponse = {
			getRecordVOs: () => [updatedRecord],
		};
		(apiService.record.update as jasmine.Spy).and.returnValue(
			Promise.resolve([{ updatedDT: '2024-03-03' }]),
		);
		(apiService.record.get as jasmine.Spy).and.returnValue(
			Promise.resolve(mockResponse),
		);

		await service.updateItems([record], ['displayName']);

		expect(apiService.record.updateStelaRecord).not.toHaveBeenCalled();
		expect(apiService.record.update).toHaveBeenCalled();
		expect(apiService.record.get).toHaveBeenCalledWith([record]);
	});

	it('should call both updateStelaRecord and legacy update when recordKey has displayTime with other properties', async () => {
		const record = new RecordVO({
			recordId: 1,
			displayTime: '2024-01-01',
			displayName: 'Test',
		});
		const updatedRecord = new RecordVO({
			recordId: 1,
			updatedDT: '2024-03-03',
			displayTime: '2024-01-01',
		});
		const mockResponse = {
			getRecordVOs: () => [updatedRecord],
		};
		(apiService.record.updateStelaRecord as jasmine.Spy).and.returnValue(
			Promise.resolve(mockResponse),
		);
		(apiService.record.update as jasmine.Spy).and.returnValue(
			Promise.resolve([{ updatedDT: '2024-03-03' }]),
		);
		(apiService.record.get as jasmine.Spy).and.returnValue(
			Promise.resolve(mockResponse),
		);

		await service.updateItems([record], ['displayTime', 'displayName']);

		expect(apiService.record.updateStelaRecord).toHaveBeenCalledWith(record);
		expect(apiService.record.update).toHaveBeenCalled();
		expect(apiService.record.get).toHaveBeenCalledWith([record]);
	});

	it('should NOT update record when recordResponse is empty', async () => {
		const recordMock = new RecordVO({ recordId: 1, folder_linkId: 10 });
		recordMock.update = jasmine.createSpy('update');
		const mockResponse = {
			getRecordVOs: () => [],
		};
		(apiService.record.get as jasmine.Spy).and.returnValue(
			Promise.resolve(mockResponse),
		);

		await service.updateItems([recordMock]);

		expect(apiService.record.update).toHaveBeenCalled();
		expect(recordMock.update).not.toHaveBeenCalled();
	});

	it('should call folder.update and getStelaFolderVOs when updating folders', async () => {
		const folder = new FolderVO({ folderId: 1, displayName: 'Test Folder' });
		const mockFolders = [folder];
		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([
					new FolderVO({ folderId: 1, updatedDT: '2024-03-03' }),
				]),
		};

		(apiService.folder.update as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);

		await service.updateItems(mockFolders);

		expect(apiService.folder.update).toHaveBeenCalledWith(mockFolders);

		expect(apiService.folder.getStelaFolderVOs).toHaveBeenCalledWith(
			mockFolders,
		);

		expect(apiService.folder.updateStelaFolder).not.toHaveBeenCalled();
	});

	it('should update folder with displayTime from server response', async () => {
		const folder = new FolderVO({
			folderId: 1,
			folder_linkId: 100,
			displayName: 'Test Folder',
		});
		const mockFolders = [folder];
		const updatedFolderVO = new FolderVO({
			folderId: 1,
			folder_linkId: 100,
			updatedDT: '2024-03-03',
			displayDT: '1985-05-20',
			displayEndDT: '1990-06-15',
			displayTime: '1985-05-20/1990-06-15',
		});

		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([updatedFolderVO]),
		};

		(apiService.folder.update as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);

		folder.update = jasmine.createSpy('update');

		await service.updateItems(mockFolders);

		expect(folder.update).toHaveBeenCalledWith(
			jasmine.objectContaining({
				updatedDT: '2024-03-03',
				displayTime: '1985-05-20/1990-06-15',
				displayDT: '1985-05-20T00:00:00.000Z',
				displayEndDT: '1990-06-15T00:00:00.000Z',
			}),
		);
	});

	it('should update folder with displayDT and displayEndDT when present in response', async () => {
		const folder = new FolderVO({
			folderId: 1,
			folder_linkId: 100,
			displayName: 'Test Folder',
		});
		const mockFolders = [folder];
		const updatedFolderVO = new FolderVO({
			folderId: 1,
			folder_linkId: 100,
			updatedDT: '2024-03-03',
			displayDT: '1985-05-20',
			displayEndDT: '1990-06-15',
		});

		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([updatedFolderVO]),
		};

		(apiService.folder.update as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);

		folder.update = jasmine.createSpy('update');

		await service.updateItems(mockFolders);

		expect(folder.update).toHaveBeenCalledWith(
			jasmine.objectContaining({
				displayDT: '1985-05-20T00:00:00.000Z',
				displayEndDT: '1990-06-15T00:00:00.000Z',
			}),
		);
	});

	it('should call updateStelaFolder when whitelist contains displayTime', async () => {
		const folder = new FolderVO({
			folderId: 1,
			displayTime: '1985-05-20T00:00:00Z',
		});
		const mockFolders = [folder];
		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([
					new FolderVO({ folderId: 1, updatedDT: '2024-03-03' }),
				]),
		};

		(apiService.folder.updateStelaFolder as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);

		await service.updateItems(mockFolders, ['displayTime']);

		expect(apiService.folder.updateStelaFolder).toHaveBeenCalledWith(folder);
		expect(apiService.folder.update).not.toHaveBeenCalled();
		expect(apiService.folder.getStelaFolderVOs).toHaveBeenCalledWith(
			mockFolders,
		);
	});

	it('should not call updateStelaFolder when whitelist does not contain displayTime', async () => {
		const folder = new FolderVO({
			folderId: 1,
			displayName: 'Test Folder',
		});
		const mockFolders = [folder];
		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([
					new FolderVO({ folderId: 1, updatedDT: '2024-03-03' }),
				]),
		};

		(apiService.folder.update as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);

		await service.updateItems(mockFolders, ['displayName']);

		expect(apiService.folder.updateStelaFolder).not.toHaveBeenCalled();
		expect(apiService.folder.update).toHaveBeenCalledWith(mockFolders, [
			'displayName',
		]);

		expect(apiService.folder.getStelaFolderVOs).toHaveBeenCalledWith(
			mockFolders,
		);
	});

	it('should call both updateStelaFolder and legacy update when whitelist has displayTime with other properties', async () => {
		const folder = new FolderVO({
			folderId: 1,
			displayTime: '1985-05-20T00:00:00Z',
			displayName: 'Test Folder',
		});
		const mockFolders = [folder];
		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([
					new FolderVO({ folderId: 1, updatedDT: '2024-03-03' }),
				]),
		};

		(apiService.folder.updateStelaFolder as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.update as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);

		await service.updateItems(mockFolders, ['displayTime', 'displayName']);

		expect(apiService.folder.updateStelaFolder).toHaveBeenCalledWith(folder);
		expect(apiService.folder.update).toHaveBeenCalledWith(mockFolders, [
			'displayName',
		]);

		expect(apiService.folder.getStelaFolderVOs).toHaveBeenCalledWith(
			mockFolders,
		);
	});

	it('should handle empty folders array and not call folder methods', async () => {
		const mockFolders: FolderVO[] = [];

		await service.updateItems(mockFolders);

		expect(apiService.folder.update).not.toHaveBeenCalled();
		expect(apiService.folder.updateStelaFolder).not.toHaveBeenCalled();
		expect(apiService.folder.getStelaFolderVOs).not.toHaveBeenCalled();
	});

	it('should reconcile a folder when the Stela response has a string folderId and no folder_linkId', async () => {
		// The in-memory folder holds a numeric folderId and a folder_linkId, while
		// the Stela response VO has a string folderId and no folder_linkId — the
		// mismatch that previously left the folder unmatched and threw on update.
		const folder = new FolderVO({
			folderId: 1,
			folder_linkId: 100,
			displayName: 'Test Folder',
		});
		const updatedFolderVO = new FolderVO({
			folderId: '1' as unknown as number,
			updatedDT: '2024-03-03',
			displayTime: '1990-07',
		});
		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([updatedFolderVO]),
		};

		(apiService.folder.updateStelaFolder as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		folder.update = jasmine.createSpy('update');

		await service.updateItems([folder], ['displayTime']);

		expect(folder.update).toHaveBeenCalledWith(
			jasmine.objectContaining({
				updatedDT: '2024-03-03',
				displayTime: '1990-07',
			}),
		);
	});

	it('should not throw when a response folder matches no in-memory folder', async () => {
		const folder = new FolderVO({
			folderId: 1,
			folder_linkId: 100,
			displayName: 'Test Folder',
		});
		const unmatchedVO = new FolderVO({
			folderId: '999' as unknown as number,
			updatedDT: '2024-03-03',
		});
		const mockFolderResponse = {
			getFolderVOs: jasmine
				.createSpy('getFolderVOs')
				.and.returnValue([unmatchedVO]),
		};

		(apiService.folder.updateStelaFolder as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve(mockFolderResponse),
		);

		await expectAsync(
			service.updateItems([folder], ['displayTime']),
		).toBeResolved();
	});

	it('should send several properties in one update and revert them together on failure', async () => {
		const messageService = TestBed.inject(MessageService);
		spyOn(messageService, 'showError');
		spyOn(console, 'error');

		const record = new RecordVO({
			recordId: 1,
			displayTime: 'original-value',
			timezone: 'America/Chicago',
		});

		(apiService.record.updateStelaRecord as jasmine.Spy).and.returnValue(
			Promise.reject({}),
		);
		(apiService.record.update as jasmine.Spy).and.returnValue(
			Promise.resolve([]),
		);

		await service.saveItemVoProperties(
			record,
			{ displayTime: 'new-value', timezone: 'Europe/Bucharest' },
			['displayTime'],
		);

		expect(record.displayTime).toBe('original-value');
		expect(record.timezone).toBe('America/Chicago');
	});

	it('should unset a property that had no value before a failed save', async () => {
		const messageService = TestBed.inject(MessageService);
		spyOn(messageService, 'showError');
		spyOn(console, 'error');

		const record = new RecordVO({ recordId: 1, displayTime: 'original-value' });

		(apiService.record.updateStelaRecord as jasmine.Spy).and.returnValue(
			Promise.reject({}),
		);
		(apiService.record.update as jasmine.Spy).and.returnValue(
			Promise.resolve([]),
		);

		await service.saveItemVoProperties(
			record,
			{ displayTime: 'new-value', timezone: 'Europe/Bucharest' },
			['displayTime'],
		);

		expect(record.displayTime).toBe('original-value');
		expect(record.timezone).toBeUndefined();
	});

	it('should apply several properties before the update call', async () => {
		const record = new RecordVO({ recordId: 1 });
		let timezoneWhenSent: string;

		(apiService.record.updateStelaRecord as jasmine.Spy).and.callFake(
			async (sentRecord: RecordVO) => {
				timezoneWhenSent = sentRecord.timezone;
				return {};
			},
		);
		(apiService.record.get as jasmine.Spy).and.returnValue(
			Promise.resolve({ getRecordVOs: () => [] }),
		);

		await service.saveItemVoProperties(
			record,
			{ displayTime: '1985-05-20', timezone: 'Europe/Bucharest' },
			['displayTime'],
		);

		expect(timezoneWhenSent).toBe('Europe/Bucharest');
		expect(record.displayTime).toBe('1985-05-20');
	});

	it('should do nothing when there is no item to save', async () => {
		await expectAsync(
			service.saveItemVoProperties(null, { displayTime: 'x' }, ['displayTime']),
		).toBeResolved();
	});

	it('should revert property and show a translatable generic error when updateStelaRecord fails', async () => {
		const messageService = TestBed.inject(MessageService);
		spyOn(messageService, 'showError');
		const consoleErrorSpy = spyOn(console, 'error');

		const record = new RecordVO({ recordId: 1, displayTime: 'original-value' });
		const httpError = {
			error: { message: 'Invalid date format' },
			message: 'Http failure',
		};

		(apiService.record.updateStelaRecord as jasmine.Spy).and.returnValue(
			Promise.reject(httpError),
		);
		(apiService.record.update as jasmine.Spy).and.returnValue(
			Promise.resolve([]),
		);

		await service.saveItemVoProperty(record, 'displayTime', 'new-value');

		expect(record.displayTime).toBe('original-value');
		expect(messageService.showError).toHaveBeenCalledWith({
			message: 'error.generic.update_fail',
			translate: true,
		});

		expect(consoleErrorSpy).toHaveBeenCalledWith(
			'Failed to save item property',
			httpError,
		);
	});

	it('should show a translatable generic error when updateStelaRecord fails without error body', async () => {
		const messageService = TestBed.inject(MessageService);
		spyOn(messageService, 'showError');
		spyOn(console, 'error');

		const record = new RecordVO({ recordId: 1, displayTime: 'original-value' });

		(apiService.record.updateStelaRecord as jasmine.Spy).and.returnValue(
			Promise.reject({}),
		);
		(apiService.record.update as jasmine.Spy).and.returnValue(
			Promise.resolve([]),
		);

		await service.saveItemVoProperty(record, 'displayTime', 'new-value');

		expect(record.displayTime).toBe('original-value');
		expect(messageService.showError).toHaveBeenCalledWith({
			message: 'error.generic.update_fail',
			translate: true,
		});
	});

	it('should revert property and show a translatable generic error when updateStelaFolder fails', async () => {
		const messageService = TestBed.inject(MessageService);
		spyOn(messageService, 'showError');
		spyOn(console, 'error');

		const folder = new FolderVO({ folderId: 1, displayTime: 'original-value' });
		const httpError = { error: { error: 'Invalid EDTF string' } };

		(apiService.folder.updateStelaFolder as jasmine.Spy).and.returnValue(
			Promise.reject(httpError),
		);
		(apiService.folder.update as jasmine.Spy).and.returnValue(
			Promise.resolve({}),
		);
		(apiService.folder.getStelaFolderVOs as jasmine.Spy).and.returnValue(
			Promise.resolve({ getFolderVOs: () => [] }),
		);

		await service.saveItemVoProperty(folder, 'displayTime', 'new-value');

		expect(folder.displayTime).toBe('original-value');
		expect(messageService.showError).toHaveBeenCalledWith({
			message: 'error.generic.update_fail',
			translate: true,
		});
	});

	describe('openLocationDialog', () => {
		it('should open LocationPickerComponent when the flag is disabled', async () => {
			const record = new RecordVO({ recordId: 123 });
			featureFlagService.isEnabled.and.returnValue(false);

			await service.openLocationDialog(record);

			expect(featureFlagService.isEnabled).toHaveBeenCalledWith(
				'uncertain-locations',
			);

			expect(dialogService.open).toHaveBeenCalledOnceWith(
				LocationPickerComponent,
				{
					data: { item: record },
					panelClass: 'dialog',
					height: 'auto',
				},
			);
		});

		it('should open UncertainLocationPickerComponent when the flag is enabled', async () => {
			const record = new RecordVO({ recordId: 123 });
			featureFlagService.isEnabled.and.callFake(
				(flag: string) => flag === 'uncertain-locations',
			);

			await service.openLocationDialog(record);

			expect(dialogService.open).toHaveBeenCalledOnceWith(
				UncertainLocationPickerComponent,
				{
					data: { item: record },
					panelClass: 'dialog',
					height: 'auto',
				},
			);
		});
	});

	describe('openCoordinateDialog', () => {
		it('should open the coordinate picker on the item location', async () => {
			const record = new RecordVO({
				recordId: 123,
				LocnVO: { latitude: 38.70786, longitude: -9.400139 },
			});

			await service.openCoordinateDialog(record);

			expect(dialogService.open).toHaveBeenCalledOnceWith(
				CoordinatePickerComponent,
				{
					data: { location: record.LocnVO },
					panelClass: 'dialog',
					height: 'auto',
				},
			);
		});
	});

	describe('saving a location through stela', () => {
		const SAVED_LOCATION = { locnId: 7, city: 'Colares', latitude: 38.78 };

		let messageService: MessageService;

		const closeDialogWith = (result: unknown): void => {
			dialogService.open.and.returnValue({ closed: of(result) } as any);
		};

		beforeEach(() => {
			messageService = TestBed.inject(MessageService);
			spyOn(messageService, 'showError');
			(
				apiService.record.updateStelaRecordLocation as jasmine.Spy
			).and.resolveTo(SAVED_LOCATION);
			(
				apiService.folder.updateStelaFolderLocation as jasmine.Spy
			).and.resolveTo(SAVED_LOCATION);
			featureFlagService.isEnabled.and.callFake(
				(flag: string) => flag === 'uncertain-locations',
			);
		});

		it('should save the place, address and precision chosen in the modal', async () => {
			const record = new RecordVO({ recordId: 123 });
			closeDialogWith({
				location: { city: 'Colares', adminOneName: 'Lisbon' },
				qualifiers: { approximate: true, uncertain: false, unknown: false },
			});

			await service.openLocationDialog(record);

			expect(apiService.record.updateStelaRecordLocation).toHaveBeenCalledWith(
				record,
				{
					name: null,
					sublocation: null,
					city: 'Colares',
					state: 'Lisbon',
					postalCode: null,
					country: null,
					precision: 'approximate',
				},
			);
		});

		it('should show the saved location on the item', async () => {
			const record = new RecordVO({ recordId: 123, locnId: 1 });
			closeDialogWith({
				location: { city: 'Colares' },
				qualifiers: { approximate: false, uncertain: false, unknown: false },
			});

			await service.openLocationDialog(record);

			expect(record.LocnVO).toEqual(SAVED_LOCATION);
			expect(record.locnId).toBe(7);
		});

		it('should save a folder location to the folder', async () => {
			const folder = new FolderVO({ folderId: 456 });
			closeDialogWith({
				location: { city: 'Colares' },
				qualifiers: { approximate: false, uncertain: false, unknown: false },
			});

			await service.openLocationDialog(folder);

			expect(apiService.folder.updateStelaFolderLocation).toHaveBeenCalledWith(
				folder,
				jasmine.objectContaining({ city: 'Colares' }),
			);

			expect(
				apiService.record.updateStelaRecordLocation,
			).not.toHaveBeenCalled();
		});

		it('should save nothing when the modal is cancelled', async () => {
			closeDialogWith(undefined);

			await service.openLocationDialog(new RecordVO({ recordId: 123 }));

			expect(
				apiService.record.updateStelaRecordLocation,
			).not.toHaveBeenCalled();
		});

		it('should leave saving to the old location picker when the flag is off', async () => {
			featureFlagService.isEnabled.and.returnValue(false);
			closeDialogWith({ location: { city: 'Colares' } });

			await service.openLocationDialog(new RecordVO({ recordId: 123 }));

			expect(
				apiService.record.updateStelaRecordLocation,
			).not.toHaveBeenCalled();
		});

		it('should save only the coordinates chosen on the map', async () => {
			const record = new RecordVO({
				recordId: 123,
				LocnVO: { city: 'Colares' },
			});
			closeDialogWith({
				location: { city: 'Colares', latitude: 38.78, longitude: -9.5 },
			});

			await service.openCoordinateDialog(record);

			expect(apiService.record.updateStelaRecordLocation).toHaveBeenCalledWith(
				record,
				{ latitude: 38.78, longitude: -9.5 },
			);
		});

		it('should save nothing when the map is cancelled', async () => {
			closeDialogWith(undefined);

			await service.openCoordinateDialog(new RecordVO({ recordId: 123 }));

			expect(
				apiService.record.updateStelaRecordLocation,
			).not.toHaveBeenCalled();
		});

		it('should save coordinates typed into the sidebar', async () => {
			const record = new RecordVO({ recordId: 123 });

			await service.saveItemCoordinates(record, {
				latitude: 38.78,
				longitude: -9.5,
			});

			expect(apiService.record.updateStelaRecordLocation).toHaveBeenCalledWith(
				record,
				{ latitude: 38.78, longitude: -9.5 },
			);
		});

		it('should report coordinates that saved', async () => {
			const isSaved = await service.saveItemCoordinates(
				new RecordVO({ recordId: 123 }),
				{ latitude: 38.78, longitude: -9.5 },
			);

			expect(isSaved).toBeTrue();
		});

		it('should clear coordinates removed in the sidebar', async () => {
			const record = new RecordVO({ recordId: 123 });

			await service.saveItemCoordinates(record, null);

			expect(apiService.record.updateStelaRecordLocation).toHaveBeenCalledWith(
				record,
				{ latitude: null, longitude: null },
			);
		});

		describe('saving a place chosen from Google', () => {
			const WESTIN_HOUSTON = {
				name: 'The Westin Houston Downtown',
				sublocation: '1520 Texas Avenue',
				city: 'Houston',
				adminOneName: 'Texas',
				postalCode: '77002',
				country: 'United States',
			};

			const WESTIN_HOUSTON_COORDINATES = {
				latitude: 29.7572,
				longitude: -95.3573,
			};

			const answerPlaceDetailsWith = (placeAndAddress: LocnVOData): void => {
				googlePlacesService.getPlaceDetails.and.resolveTo({
					placeAndAddress,
					coordinates: WESTIN_HOUSTON_COORDINATES,
				});
			};

			const saveStelaRecordLocationAs = (savedLocation: LocnVOData): void => {
				(
					apiService.record.updateStelaRecordLocation as jasmine.Spy
				).and.resolveTo(savedLocation);
			};

			beforeEach(() => {
				answerPlaceDetailsWith(WESTIN_HOUSTON);
			});

			it('should save the place and address without coordinates', async () => {
				const record = new RecordVO({
					recordId: 123,
					LocnVO: { latitude: 29.757, longitude: -95.357 },
				});

				await service.saveGooglePlace(record, 'westin-houston');

				expect(googlePlacesService.getPlaceDetails).toHaveBeenCalledWith(
					'westin-houston',
				);

				expect(
					apiService.record.updateStelaRecordLocation,
				).toHaveBeenCalledWith(record, {
					name: 'The Westin Houston Downtown',
					sublocation: '1520 Texas Avenue',
					city: 'Houston',
					state: 'Texas',
					postalCode: '77002',
					country: 'United States',
					precision: null,
				});
			});

			it('should clear the address parts the place does not have', async () => {
				answerPlaceDetailsWith({
					name: 'Texas',
					adminOneName: 'Texas',
					country: 'United States',
				});
				const record = new RecordVO({
					recordId: 123,
					LocnVO: { city: 'Austin', postalCode: '78701' },
				});

				await service.saveGooglePlace(record, 'texas');

				expect(
					apiService.record.updateStelaRecordLocation,
				).toHaveBeenCalledWith(
					record,
					jasmine.objectContaining({
						sublocation: null,
						city: null,
						postalCode: null,
					}),
				);
			});

			it('should keep a place approximate and uncertain', async () => {
				const record = new RecordVO({
					recordId: 123,
					LocnVO: { locationPrecision: 'approximate-uncertain' },
				});

				await service.saveGooglePlace(record, 'westin-houston');

				expect(
					apiService.record.updateStelaRecordLocation,
				).toHaveBeenCalledWith(
					record,
					jasmine.objectContaining({ precision: 'approximate-uncertain' }),
				);
			});

			it('should stop calling a place unknown once it is chosen', async () => {
				const record = new RecordVO({
					recordId: 123,
					LocnVO: { locationPrecision: 'unknown' },
				});

				await service.saveGooglePlace(record, 'westin-houston');

				expect(
					apiService.record.updateStelaRecordLocation,
				).toHaveBeenCalledWith(
					record,
					jasmine.objectContaining({ precision: null }),
				);
			});

			it('should save a place on a folder to the folder', async () => {
				const folder = new FolderVO({ folderId: 456 });

				await service.saveGooglePlace(folder, 'westin-houston');

				expect(
					apiService.folder.updateStelaFolderLocation,
				).toHaveBeenCalledWith(
					folder,
					jasmine.objectContaining({ city: 'Houston' }),
				);
			});

			it('should show the saved place on the item', async () => {
				const record = new RecordVO({ recordId: 123 });

				await service.saveGooglePlace(record, 'westin-houston');

				expect(record.LocnVO).toEqual(SAVED_LOCATION);
			});

			it('should suggest the place coordinates when the item has none', async () => {
				saveStelaRecordLocationAs({ name: 'The Westin Houston Downtown' });
				const record = new RecordVO({ recordId: 123 });

				const suggestedCoordinates = await service.saveGooglePlace(
					record,
					'westin-houston',
				);

				expect(suggestedCoordinates).toEqual(WESTIN_HOUSTON_COORDINATES);
			});

			it('should suggest no coordinates when the item already has some', async () => {
				saveStelaRecordLocationAs({
					name: 'The Westin Houston Downtown',
					latitude: 38.78,
					longitude: -9.5,
				});
				const record = new RecordVO({ recordId: 123 });

				const suggestedCoordinates = await service.saveGooglePlace(
					record,
					'westin-houston',
				);

				expect(suggestedCoordinates).toBeNull();
			});

			it('should suggest no coordinates when the place fails to save', async () => {
				(
					apiService.record.updateStelaRecordLocation as jasmine.Spy
				).and.rejectWith(new Error());
				const record = new RecordVO({ recordId: 123 });

				const suggestedCoordinates = await service.saveGooglePlace(
					record,
					'westin-houston',
				);

				expect(suggestedCoordinates).toBeNull();
			});

			it('should tell the user and save nothing when Google cannot find the place', async () => {
				googlePlacesService.getPlaceDetails.and.rejectWith(new Error());
				const record = new RecordVO({ recordId: 123 });

				await service.saveGooglePlace(record, 'westin-houston');

				expect(messageService.showError).toHaveBeenCalledWith({
					message: 'There was a problem saving the location.',
				});

				expect(
					apiService.record.updateStelaRecordLocation,
				).not.toHaveBeenCalled();
			});
		});

		it('should tell the user when the location fails to save', async () => {
			const record = new RecordVO({
				recordId: 123,
				LocnVO: { city: 'Sintra' },
			});
			(
				apiService.record.updateStelaRecordLocation as jasmine.Spy
			).and.rejectWith(new Error());

			const isSaved = await service.saveItemCoordinates(record, null);

			expect(isSaved).toBeFalse();

			expect(messageService.showError).toHaveBeenCalledWith({
				message: 'There was a problem saving the location.',
			});

			expect(record.LocnVO).toEqual({ city: 'Sintra' });
		});
	});

	describe('openShareDialog', () => {
		const mockShareLink: ShareLink = {
			id: 'link1',
			itemId: '123',
			itemType: 'record',
			token: 'abc',
			permissionsLevel: 'viewer',
			accessRestrictions: 'none',
			maxUses: null,
			usesExpended: null,
			createdAt: new Date('2024-01-01'),
			updatedAt: new Date('2024-01-01'),
		};

		describe('desktop', () => {
			beforeEach(() => {
				deviceService.isMobile.and.returnValue(false);
			});

			it('should open SharingDialogComponent for a record', async () => {
				const record = new RecordVO({ recordId: 123 });
				(apiService.record.getRecordShareLink as jasmine.Spy).and.resolveTo([
					mockShareLink,
				]);

				await service.openShareDialog(record);

				expect(apiService.record.getRecordShareLink).toHaveBeenCalledWith(
					record,
				);

				expect(dialogService.open).toHaveBeenCalledWith(
					SharingDialogComponent,
					{
						data: {
							item: record,
							newShare: mockShareLink,
						},
						width: '600px',
						panelClass: 'dialog',
					},
				);
			});

			it('should open SharingDialogComponent for a folder', async () => {
				const folder = new FolderVO({ folderId: 456 });
				(apiService.folder.getFolderShareLink as jasmine.Spy).and.resolveTo([
					mockShareLink,
				]);

				await service.openShareDialog(folder);

				expect(apiService.folder.getFolderShareLink).toHaveBeenCalledWith(
					folder,
				);

				expect(dialogService.open).toHaveBeenCalledWith(
					SharingDialogComponent,
					{
						data: {
							item: folder,
							newShare: mockShareLink,
						},
						width: '600px',
						panelClass: 'dialog',
					},
				);
			});

			it('should pass undefined as newShare when no share links exist', async () => {
				const record = new RecordVO({ recordId: 123 });
				(apiService.record.getRecordShareLink as jasmine.Spy).and.resolveTo([]);

				await service.openShareDialog(record);

				expect(dialogService.open).toHaveBeenCalledWith(
					SharingDialogComponent,
					{
						data: {
							item: record,
							newShare: undefined,
						},
						width: '600px',
						panelClass: 'dialog',
					},
				);
			});

			it('should not open dialog when getShareLinkByItemId throws an error', async () => {
				const record = new RecordVO({ recordId: 123 });
				(apiService.record.getRecordShareLink as jasmine.Spy).and.rejectWith(
					new Error('API error'),
				);

				await service.openShareDialog(record);

				expect(dialogService.open).not.toHaveBeenCalled();
			});
		});

		describe('mobile', () => {
			beforeEach(() => {
				deviceService.isMobile.and.returnValue(true);
			});

			it('should open SharingComponent for a record', async () => {
				const record = new RecordVO({ recordId: 123 });
				const mockShareByUrlVO = { shareby_urlId: 123 };
				const mockResponse = {
					getShareByUrlVO: () => mockShareByUrlVO,
				};

				(apiService.share.getShareLink as jasmine.Spy).and.resolveTo(
					mockResponse,
				);
				shareLinksApiService.getShareLinksById.and.resolveTo([mockShareLink]);

				await service.openShareDialog(record);

				expect(apiService.share.getShareLink).toHaveBeenCalledWith(record);
				expect(shareLinksApiService.getShareLinksById).toHaveBeenCalledWith([
					123,
				]);

				expect(dialogService.open).toHaveBeenCalledWith(SharingComponent, {
					panelClass: 'dialog',
					data: {
						item: record,
						link: mockShareByUrlVO,
						newShare: mockShareLink,
					},
				});
			});

			it('should not open dialog when getShareLink throws an error', async () => {
				const record = new RecordVO({ recordId: 123 });
				(apiService.share.getShareLink as jasmine.Spy).and.rejectWith(
					new Error('API error'),
				);

				await service.openShareDialog(record);

				expect(dialogService.open).not.toHaveBeenCalled();
			});

			it('should pass undefined as newShare when getShareByUrlVO returns null', async () => {
				const record = new RecordVO({ recordId: 123 });
				const mockResponse = {
					getShareByUrlVO: () => null,
				};

				(apiService.share.getShareLink as jasmine.Spy).and.resolveTo(
					mockResponse,
				);

				await service.openShareDialog(record);

				expect(shareLinksApiService.getShareLinksById).not.toHaveBeenCalled();
				expect(dialogService.open).toHaveBeenCalledWith(SharingComponent, {
					panelClass: 'dialog',
					data: {
						item: record,
						link: null,
						newShare: undefined,
					},
				});
			});
		});
	});

	it('should call refreshAccountDebounced and refreshCurrentFolder after successful deletion', async () => {
		const record = new RecordVO({ recordId: 1 });
		(apiService as any).record.delete = jasmine
			.createSpy('delete')
			.and.returnValue(Promise.resolve());
		accountService.refreshAccountDebounced = Object.assign(
			jasmine.createSpy('refreshAccountDebounced'),
			{
				cancel: jasmine.createSpy('cancel'),
				flush: jasmine.createSpy('flush'),
			},
		) as any;
		(mockDataService as any).refreshCurrentFolder = jasmine.createSpy(
			'refreshCurrentFolder',
		);

		await service.deleteItems([record]);

		expect(accountService.refreshAccountDebounced).toHaveBeenCalled();
		expect(mockDataService.refreshCurrentFolder).toHaveBeenCalled();
	});

	it('should call refreshAccountDebounced and refreshCurrentFolder even when deletion fails', async () => {
		const record = new RecordVO({ recordId: 1 });
		(apiService as any).record.delete = jasmine
			.createSpy('delete')
			.and.returnValue(Promise.reject(new Error('API error')));
		accountService.refreshAccountDebounced = Object.assign(
			jasmine.createSpy('refreshAccountDebounced'),
			{
				cancel: jasmine.createSpy('cancel'),
				flush: jasmine.createSpy('flush'),
			},
		) as any;
		(mockDataService as any).refreshCurrentFolder = jasmine.createSpy(
			'refreshCurrentFolder',
		);

		try {
			await service.deleteItems([record]);
		} catch (e) {
			// the try will fail, because we are testing the finally block
		}

		expect(accountService.refreshAccountDebounced).toHaveBeenCalled();
		expect(mockDataService.refreshCurrentFolder).toHaveBeenCalled();
	});
});
