import { fakeAsync, TestBed, tick } from '@angular/core/testing';
import {
	HttpTestingController,
	provideHttpClientTesting,
} from '@angular/common/http/testing';
import { of } from 'rxjs';
import { environment } from '@root/environments/environment';
import { HttpService } from '@shared/services/http/http.service';
import {
	convertStelaLocationToLocnVOData,
	convertStelaRecordToRecordVO,
	RecordRepo,
	RecordResponse,
	StelaLocation,
} from '@shared/services/api/record.repo';
import { RecordVO } from '@root/app/models';
import {
	provideHttpClient,
	withInterceptorsFromDi,
} from '@angular/common/http';
import { ShareLink } from '@root/app/share-links/models/share-link';
import { GeneratedFileStatus } from '@models/file-vo';
import { HttpV2Service } from '../http-v2/http-v2.service';

describe('RecordRepo', () => {
	let repo: RecordRepo;
	let httpMock: HttpTestingController;
	let httpService: HttpService;
	let httpV2Service: HttpV2Service;

	beforeEach(() => {
		TestBed.configureTestingModule({
			imports: [],
			providers: [
				HttpService,
				HttpV2Service,
				provideHttpClient(withInterceptorsFromDi()),
				provideHttpClientTesting(),
			],
		});

		httpService = TestBed.inject(HttpService);
		httpV2Service = TestBed.inject(HttpV2Service);
		repo = new RecordRepo(httpService, httpV2Service);
		httpMock = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpMock.verify();
	});

	// in order to test that the request is made with the auth token,
	// with the share token and that the fallback works, the test suite
	// should be refactored to mock the http and httpV2 services

	// isolating the record.repo service functionality from other
	// dependencies would make the tests more reliable
	it('should use a V2 request to get records by id', fakeAsync(() => {
		const fakeRecordVO = {
			recordId: 5,
		} as unknown as RecordVO;

		const recordPromise = repo.get([fakeRecordVO]);

		tick();

		const req = httpMock.expectOne(
			`${environment.apiUrl}/v2/record?recordIds[]=5`,
		);

		expect(req.request.method).toBe('GET');
		expect(req.request.headers.get('Request-Version')).toBe('2');
		req.flush([fakeRecordVO]);
		recordPromise.then((recordResponse: RecordResponse) => {
			expect(recordResponse).toBeDefined();
		});
	}));

	it('should use a V2 request for registerRecord', (done) => {
		const testRecord = new RecordVO({
			displayName: 'test',
			parentFolderId: 1,
			uploadFileName: 'test.jpg',
			size: 1234,
		});
		const testUrl = 'test';

		repo
			.registerRecord(testRecord, testUrl, '1')
			.then((_) => {
				done();
			})
			.catch(done.fail);

		const req = httpMock.expectOne(
			`${environment.apiUrl}/record/registerRecord`,
		);

		expect(req.request.method).toBe('POST');
		expect(req.request.headers.get('Request-Version')).toBe('2');
		expect(req.request.body).toEqual({
			displayName: testRecord.displayName,
			parentFolderId: testRecord.parentFolderId,
			uploadFileName: testRecord.uploadFileName,
			size: testRecord.size,
			s3url: testUrl,
			archiveId: '1',
		});
		req.flush(testRecord);
	});

	it('should send a POST request for update', (done) => {
		const testData = {
			recordId: 1,
			displayName: 'Updated Test',
			parentFolderId: 2,
			uploadFileName: 'updated.jpg',
			size: 4321,
		};
		const testRecord = new RecordVO(testData);
		const archiveId = 10;

		repo
			.update([testRecord], archiveId)
			.then((_) => {
				done();
			})
			.catch(done.fail);

		const req = httpMock.expectOne(`${environment.apiUrl}/record/update`);

		expect(req.request.method).toBe('POST');
		expect(req.request.headers.get('Request-Version')).toBe('2');
		for (const property in testData) {
			if (Object.hasOwn(testData, property)) {
				expect(req.request.body[property]).toBe(testData[property]);
			}
		}

		expect(req.request.body.archiveId).toBe(archiveId);

		req.flush(testRecord);
	});

	it('should adjust property names properly for v2 update', (done) => {
		const testRecord = new RecordVO({
			recordId: 1,
			displayDT: '2025-01-01T00:00:00.000Z',
		});
		const archiveId = 10;

		repo
			.update([testRecord], archiveId)
			.then((_) => {
				done();
			})
			.catch(done.fail);

		const req = httpMock.expectOne(`${environment.apiUrl}/record/update`);

		expect(req.request.method).toBe('POST');
		expect(req.request.headers.get('Request-Version')).toBe('2');
		expect(req.request.body.displayDt).toBe('2025-01-01T00:00:00.000Z');

		req.flush(testRecord);
	});

	describe('getRecordShareLink', () => {
		let httpV2GetSpy: jasmine.Spy;
		let httpSendRequestPromiseSpy: jasmine.Spy;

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

		beforeEach(() => {
			httpV2GetSpy = spyOn(httpV2Service, 'get');
			httpSendRequestPromiseSpy = spyOn(httpService, 'sendRequestPromise');
		});

		it('should fetch share links using recordId when available', async () => {
			const recordVO = new RecordVO({ recordId: 123 });

			httpV2GetSpy.and.returnValue(of([{ items: [mockShareLink] }]));

			const result = await repo.getRecordShareLink(recordVO);

			expect(httpV2GetSpy).toHaveBeenCalledWith('v2/record/123/share-links');
			expect(result).toEqual([mockShareLink]);
		});

		it('should fetch recordId by archiveNbr when recordId is not available', async () => {
			const recordVO = new RecordVO({ archiveNbr: 'archive-456' });

			httpSendRequestPromiseSpy.and.resolveTo({
				getRecordVO: () => new RecordVO({ recordId: 789 }),
			});
			httpV2GetSpy.and.returnValue(of([{ items: [mockShareLink] }]));

			const result = await repo.getRecordShareLink(recordVO);

			expect(httpSendRequestPromiseSpy).toHaveBeenCalledWith(
				'/record/get',
				[{ RecordVO: jasmine.objectContaining({ archiveNbr: 'archive-456' }) }],
				jasmine.any(Object),
			);

			expect(httpV2GetSpy).toHaveBeenCalledWith('v2/record/789/share-links');
			expect(result).toEqual([mockShareLink]);
		});

		it('should return empty array when no share links exist', async () => {
			const recordVO = new RecordVO({ recordId: 123 });

			httpV2GetSpy.and.returnValue(of([{ items: [] }]));

			const result = await repo.getRecordShareLink(recordVO);

			expect(result).toEqual([]);
		});
	});

	describe('convertStelaLocationToLocnVOData', () => {
		it('returns null when the stela location has no id', () => {
			expect(convertStelaLocationToLocnVOData(null)).toBeNull();
			expect(
				convertStelaLocationToLocnVOData({ id: '' } as StelaLocation),
			).toBeNull();
		});

		it('keeps the timezone out of the location VO', () => {
			const result = convertStelaLocationToLocnVOData({
				id: '42',
				timezone: 'Europe/Bucharest',
			} as StelaLocation);

			expect('timezone' in result).toBeFalse();
		});

		it('parses the id and remaps state/precision onto the LocnVO shape', () => {
			const stelaLocation: StelaLocation = {
				id: '42',
				name: "Jean Valjean's House",
				sublocation: '55 Rue Plumet',
				city: 'Paris',
				state: 'Ile-de-France',
				postalCode: '75007',
				country: 'France',
				latitude: 48.83,
				longitude: 2.3,
				altitudeMeters: 35,
				precision: 'approximate',
			};

			const result = convertStelaLocationToLocnVOData(stelaLocation);

			expect(result.locnId).toBe(42);
			expect(result.name).toBe("Jean Valjean's House");
			expect(result.sublocation).toBe('55 Rue Plumet');
			expect(result.city).toBe('Paris');
			expect(result.adminOneName).toBe('Ile-de-France');
			expect(result.postalCode).toBe('75007');
			expect(result.country).toBe('France');
			expect(result.altitudeMeters).toBe(35);
			expect(result.locationPrecision).toBe('approximate');

			expect((result as Record<string, unknown>).state).toBeUndefined();
			expect((result as Record<string, unknown>).precision).toBeUndefined();
		});

		it('coerces null state/precision to undefined', () => {
			const stelaLocation: StelaLocation = {
				id: '7',
				state: null,
				precision: null,
			};

			const result = convertStelaLocationToLocnVOData(stelaLocation);

			expect(result.adminOneName).toBeUndefined();
			expect(result.locationPrecision).toBeUndefined();
		});

		it('shims legacy fields when the modern location fields are absent', () => {
			const stelaLocation: StelaLocation = {
				id: '7',
				name: null,
				sublocation: null,
				city: null,
				country: null,
				streetNumber: '239',
				streetName: 'Glenwood Road',
				locality: 'Melrose Park',
				countryCode: 'US',
				displayName: 'Home',
			};

			const result = convertStelaLocationToLocnVOData(stelaLocation);

			expect(result.sublocation).toBe('239 Glenwood Road');
			expect(result.city).toBe('Melrose Park');
			expect(result.name).toBe('Home');
			expect(result.country).toBe('US');
		});

		it('prefers the modern fields over legacy when both are present', () => {
			const stelaLocation: StelaLocation = {
				id: '7',
				name: 'Modern Name',
				sublocation: 'Modern Sublocation',
				city: 'Modern City',
				streetNumber: '239',
				streetName: 'Glenwood Road',
				locality: 'Melrose Park',
				displayName: 'Legacy Name',
			};

			const result = convertStelaLocationToLocnVOData(stelaLocation);

			expect(result.sublocation).toBe('Modern Sublocation');
			expect(result.city).toBe('Modern City');
			expect(result.name).toBe('Modern Name');
		});
	});

	describe('updateStelaRecord', () => {
		let httpV2PatchSpy: jasmine.Spy;
		let httpSendRequestPromiseSpy: jasmine.Spy;

		const fakeStelaRecord = {
			recordId: 42,
			displayName: 'Test Record',
			archiveNumber: 'arch-1',
			displayDate: '2025-01-01',
			displayTime: '1985-05-20T10:00:00+05:30',
			folderLinkId: '1',
			folderLinkType: 'type.folder_link.private',
			parentFolderLinkId: '2',
			thumbUrl200: '',
			thumbUrl500: '',
			thumbUrl1000: '',
			thumbUrl2000: '',
			location: null,
			files: [],
			createdAt: '2025-01-01',
			updatedAt: '2025-01-01',
			archive: { id: '1', name: 'Archive', thumbURL200: '' },
			shares: null,
			tags: null,
		};

		beforeEach(() => {
			httpV2PatchSpy = spyOn(httpV2Service, 'patch');
			httpSendRequestPromiseSpy = spyOn(httpService, 'sendRequestPromise');
		});

		it('should send a PATCH request with displayTime', async () => {
			const recordVO = new RecordVO({
				recordId: 42,
				displayTime: '1985-05-20T00:00:00.000Z',
			});

			httpV2PatchSpy.and.returnValue(of([fakeStelaRecord]));

			const result = await repo.updateStelaRecord(recordVO);

			expect(httpV2PatchSpy).toHaveBeenCalledWith('v2/records/42', {
				displayTime: '1985-05-20T00:00:00.000Z',
			});

			expect(result).toBeInstanceOf(RecordResponse);
		});

		it('should send the timezone as location metadata when the record has one', async () => {
			const recordVO = new RecordVO({
				recordId: 42,
				displayTime: '1985-05-20T00:00:00.000Z',
				timezone: 'Europe/Bucharest',
			});

			httpV2PatchSpy.and.returnValue(of([fakeStelaRecord]));

			await repo.updateStelaRecord(recordVO);

			expect(httpV2PatchSpy).toHaveBeenCalledWith('v2/records/42', {
				displayTime: '1985-05-20T00:00:00.000Z',
				location: { timezone: 'Europe/Bucharest' },
			});
		});

		it('should send a null timezone only when it is explicitly cleared', async () => {
			const recordVO = new RecordVO({
				recordId: 42,
				displayTime: null,
				timezone: null,
			});

			httpV2PatchSpy.and.returnValue(of([fakeStelaRecord]));

			await repo.updateStelaRecord(recordVO);

			expect(httpV2PatchSpy).toHaveBeenCalledWith('v2/records/42', {
				displayTime: null,
				location: { timezone: null },
			});
		});

		it('should omit location entirely when the timezone is untouched', async () => {
			const recordVO = new RecordVO({
				recordId: 42,
				displayTime: '1985-05-20T00:00:00.000Z',
			});

			httpV2PatchSpy.and.returnValue(of([fakeStelaRecord]));

			await repo.updateStelaRecord(recordVO);

			expect(httpV2PatchSpy).toHaveBeenCalledWith('v2/records/42', {
				displayTime: '1985-05-20T00:00:00.000Z',
			});
		});

		it('should look up recordId by archiveNbr when recordId is not available', async () => {
			const recordVO = new RecordVO({
				archiveNbr: 'archive-100',
				displayTime: '2000-03-01T00:00:00.000Z',
			});

			httpSendRequestPromiseSpy.and.resolveTo({
				getRecordVO: () => new RecordVO({ recordId: 99 }),
			});
			httpV2PatchSpy.and.returnValue(of([fakeStelaRecord]));

			await repo.updateStelaRecord(recordVO);

			expect(httpSendRequestPromiseSpy).toHaveBeenCalledWith(
				'/record/get',
				[{ RecordVO: jasmine.objectContaining({ archiveNbr: 'archive-100' }) }],
				jasmine.any(Object),
			);

			expect(httpV2PatchSpy).toHaveBeenCalledWith('v2/records/99', {
				displayTime: '2000-03-01T00:00:00.000Z',
			});
		});

		it('should return a RecordResponse with converted record data', async () => {
			const recordVO = new RecordVO({
				recordId: 42,
				displayTime: '1985-05-01T00:00:00.000Z',
			});

			httpV2PatchSpy.and.returnValue(of([fakeStelaRecord]));

			const result = await repo.updateStelaRecord(recordVO);
			const resultRecord = result.getRecordVO();

			expect(resultRecord).toBeInstanceOf(RecordVO);
		});
	});

	describe('updateStelaRecordLocation', () => {
		let httpV2PatchSpy: jasmine.Spy;

		const stelaRecordWithLocation = (location: unknown) => ({
			data: {
				recordId: 42,
				archiveNumber: 'arch-1',
				location,
				files: [],
				tags: null,
				shares: null,
			},
		});

		beforeEach(() => {
			httpV2PatchSpy = spyOn(httpV2Service, 'patch');
		});

		it('should send the location to stela', async () => {
			httpV2PatchSpy.and.returnValue(
				of([stelaRecordWithLocation({ id: '7', city: 'Colares' })]),
			);

			await repo.updateStelaRecordLocation(new RecordVO({ recordId: 42 }), {
				city: 'Colares',
				precision: 'approximate',
			});

			expect(httpV2PatchSpy).toHaveBeenCalledWith('v2/records/42', {
				location: { city: 'Colares', precision: 'approximate' },
			});
		});

		it('should return the saved location', async () => {
			httpV2PatchSpy.and.returnValue(
				of([
					stelaRecordWithLocation({
						id: '7',
						city: 'Colares',
						state: 'Lisbon',
						precision: 'unknown',
					}),
				]),
			);

			const saved = await repo.updateStelaRecordLocation(
				new RecordVO({ recordId: 42 }),
				{ precision: 'unknown' },
			);

			expect(saved).toEqual(
				jasmine.objectContaining({
					locnId: 7,
					city: 'Colares',
					adminOneName: 'Lisbon',
					locationPrecision: 'unknown',
				}),
			);
		});

		it('should return no location once it is gone', async () => {
			httpV2PatchSpy.and.returnValue(of([stelaRecordWithLocation(null)]));

			const saved = await repo.updateStelaRecordLocation(
				new RecordVO({ recordId: 42 }),
				{ latitude: null, longitude: null },
			);

			expect(saved).toBeNull();
		});
	});

	describe('convertStelaRecordToRecordVO', () => {
		const baseStelaRecord = {
			recordId: 42,
			displayName: 'Test Record',
			archiveNumber: 'arch-1',
			displayDate: '2025-01-01',
			folderLinkId: '1',
			folderLinkType: 'type.folder_link.private' as any,
			parentFolderLinkId: '2',
			thumbUrl200: '',
			thumbUrl500: '',
			thumbUrl1000: '',
			thumbUrl2000: '',
			location: null,
			files: [],
			createdAt: '2025-01-01',
			updatedAt: '2025-01-01',
			archive: { id: '1', name: 'Archive', thumbURL200: '' },
			shares: null,
			tags: null,
		};

		it('should map displayTime from the stela record', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				displayTime: '1985-05-20T10:00:00+05:30',
			} as any);

			expect(record.displayTime).toBe('1985-05-20T10:00:00+05:30');
		});

		it('should map accessCopyStatus from the stela record', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				accessCopyStatus: GeneratedFileStatus.Processing,
			} as any);

			expect(record.accessCopyStatus).toBe(GeneratedFileStatus.Processing);
		});

		it('should keep a null accessCopyStatus, which means no copy is expected', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				accessCopyStatus: null,
			} as any);

			expect(record.accessCopyStatus).toBeNull();
		});

		it('should leave accessCopyStatus undefined when stela does not send it', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
			} as any);

			expect(record.accessCopyStatus).toBeUndefined();
		});

		it('should map publicAt from the stela record to publicDT', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				publicAt: '2023-01-21T00:00:00.000Z',
			} as any);

			expect(record.publicDT).toBe('2023-01-21T00:00:00.000Z');
		});

		it('should keep a null publicAt as a null publicDT for private records', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				publicAt: null,
			} as any);

			expect(record.publicDT).toBeNull();
		});

		it('should leave displayTime undefined when not present in stela record', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
			} as any);

			expect(record.displayTime).toBeUndefined();
		});

		it('should lift the timezone off the location and onto the record', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				location: { id: '42', timezone: 'Europe/Bucharest' },
			} as any);

			expect(record.timezone).toBe('Europe/Bucharest');
		});

		it('should keep the timezone even when there is no location row', () => {
			// Stela nests the record's timezone in a location with a null id.
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				location: { id: null, timezone: 'Europe/Bucharest' },
			} as any);

			expect(record.timezone).toBe('Europe/Bucharest');
			expect(record.LocnVO).toBeNull();
		});

		it('should null the timezone when the record has none', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				location: { id: '42' },
			} as any);

			expect(record.timezone).toBeNull();
		});

		it('maps thumbnailUrls to all thumb fields', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				thumbnailUrls: {
					'200': 'https://example.com/200',
					'256': 'https://example.com/256',
					'500': 'https://example.com/500',
					'1000': 'https://example.com/1000',
					'2000': 'https://example.com/2000',
				},
			} as any);

			expect(record.thumbURL200).toBe('https://example.com/200');
			expect(record.thumbURL500).toBe('https://example.com/500');
			expect(record.thumbURL1000).toBe('https://example.com/1000');
			expect(record.thumbURL2000).toBe('https://example.com/2000');
			expect(record.thumbnail256).toBe('https://example.com/256');
		});

		it("should translate Stela's role into ours", () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				accessRole: 'viewer',
			} as any);

			expect(record.accessRole).toBe('access.role.viewer');
		});

		it('should translate manager to manager, not curator', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				accessRole: 'manager',
			} as any);

			expect(record.accessRole).toBe('access.role.manager');
		});

		it('should add no role at all when Stela sends nothing', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
			} as any);

			expect(Object.hasOwn(record, 'accessRole')).toBeFalse();
		});

		it('should add no role at all when Stela sends null', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				accessRole: null,
			} as any);

			expect(Object.hasOwn(record, 'accessRole')).toBeFalse();
		});

		it('should add no role at all when Stela sends one we cannot translate', () => {
			const record = convertStelaRecordToRecordVO({
				...baseStelaRecord,
				accessRole: 'archivist',
			} as any);

			expect(Object.hasOwn(record, 'accessRole')).toBeFalse();
		});

		it('should merge onto an existing record without breaking its role', () => {
			const existingRecord = new RecordVO({
				recordId: 42,
				accessRole: 'access.role.curator',
			});

			existingRecord.update(
				convertStelaRecordToRecordVO({
					...baseStelaRecord,
					accessRole: 'owner',
				} as any),
			);

			expect(existingRecord.accessRole).toBe('access.role.owner');
		});
	});
});
