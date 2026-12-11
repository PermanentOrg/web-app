import { TestBed } from '@angular/core/testing';
import {
	TEST_STELA_API_BASE_URL,
	provideTestStelaApiBaseUrl,
} from '../../testing/provide-test-stela-api-base-url';
import { StelaApiUrlService } from './stela-api-url.service';

describe('StelaApiUrlService', () => {
	let stelaApiUrlService: StelaApiUrlService;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [StelaApiUrlService, provideTestStelaApiBaseUrl()],
		});
		stelaApiUrlService = TestBed.inject(StelaApiUrlService);
	});

	it('should build a stela url from an endpoint path', () => {
		expect(stelaApiUrlService.buildStelaApiUrl('/events/checklist')).toBe(
			`${TEST_STELA_API_BASE_URL}/events/checklist`,
		);
	});

	it('should recognise stela urls', () => {
		expect(
			stelaApiUrlService.isStelaApiUrl(`${TEST_STELA_API_BASE_URL}/archives`),
		).toBeTrue();
	});

	it('should not recognise other urls as stela urls', () => {
		expect(
			stelaApiUrlService.isStelaApiUrl('https://stela.test/api/archive/get'),
		).toBeFalse();

		expect(
			stelaApiUrlService.isStelaApiUrl(`${TEST_STELA_API_BASE_URL}-other/x`),
		).toBeFalse();
	});
});
