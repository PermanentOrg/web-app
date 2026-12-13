import {
	HttpClient,
	HttpErrorResponse,
	HttpStatusCode,
	provideHttpClient,
	withInterceptors,
} from '@angular/common/http';
import {
	HttpTestingController,
	provideHttpClientTesting,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { MockProvider } from 'ng-mocks';
import {
	TEST_STELA_API_BASE_URL,
	provideTestStelaApiBaseUrl,
} from '../../testing/provide-test-stela-api-base-url';
import { LEGACY_LOGIN_URL } from '../legacy/legacy-app-urls';
import { LegacySessionService } from '../legacy/legacy-session.service';
import { stelaAuthTokenInterceptor } from './stela-auth-token.interceptor';

describe('stelaAuthTokenInterceptor', () => {
	const stelaEndpointUrl = `${TEST_STELA_API_BASE_URL}/archives`;
	let storedAuthToken: string | null;
	let httpClient: HttpClient;
	let httpTestingController: HttpTestingController;

	beforeEach(() => {
		storedAuthToken = 'stored-auth-token';
		TestBed.configureTestingModule({
			providers: [
				provideHttpClient(withInterceptors([stelaAuthTokenInterceptor])),
				provideHttpClientTesting(),
				provideRouter([]),
				provideTestStelaApiBaseUrl(),
				MockProvider(LegacySessionService, {
					readAuthToken: () => storedAuthToken,
				}),
			],
		});
		httpClient = TestBed.inject(HttpClient);
		httpTestingController = TestBed.inject(HttpTestingController);
		spyOn(TestBed.inject(Router), 'navigateByUrl').and.resolveTo(true);
	});

	afterEach(() => {
		httpTestingController.verify();
	});

	it('should send the stored auth token to stela', () => {
		httpClient.get(stelaEndpointUrl).subscribe();

		const stelaRequest = httpTestingController.expectOne(stelaEndpointUrl);

		expect(stelaRequest.request.headers.get('Authorization')).toBe(
			'Bearer stored-auth-token',
		);
		stelaRequest.flush({});
	});

	it('should not send the auth token anywhere else', () => {
		const otherUrl = 'https://elsewhere.test/resource';
		httpClient.get(otherUrl).subscribe();

		const otherRequest = httpTestingController.expectOne(otherUrl);

		expect(otherRequest.request.headers.has('Authorization')).toBeFalse();
		otherRequest.flush({});
	});

	it('should send no auth header when no token is stored', () => {
		storedAuthToken = null;
		httpClient.get(stelaEndpointUrl).subscribe();

		const stelaRequest = httpTestingController.expectOne(stelaEndpointUrl);

		expect(stelaRequest.request.headers.has('Authorization')).toBeFalse();
		stelaRequest.flush({});
	});

	it('should send the visitor to the old login page when stela rejects the session', () => {
		let receivedError: unknown;
		httpClient.get(stelaEndpointUrl).subscribe({
			error: (requestError: unknown) => {
				receivedError = requestError;
			},
		});

		httpTestingController
			.expectOne(stelaEndpointUrl)
			.flush(null, { status: HttpStatusCode.Unauthorized, statusText: '' });

		expect(TestBed.inject(Router).navigateByUrl).toHaveBeenCalledWith(
			LEGACY_LOGIN_URL,
		);

		expect((receivedError as HttpErrorResponse).status).toBe(
			HttpStatusCode.Unauthorized,
		);
	});

	it('should leave other errors to the caller', () => {
		let receivedError: unknown;
		httpClient.get(stelaEndpointUrl).subscribe({
			error: (requestError: unknown) => {
				receivedError = requestError;
			},
		});

		httpTestingController.expectOne(stelaEndpointUrl).flush(null, {
			status: HttpStatusCode.InternalServerError,
			statusText: '',
		});

		expect(TestBed.inject(Router).navigateByUrl).not.toHaveBeenCalled();
		expect((receivedError as HttpErrorResponse).status).toBe(
			HttpStatusCode.InternalServerError,
		);
	});
});
