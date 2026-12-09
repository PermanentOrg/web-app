import { TestBed } from '@angular/core/testing';
import { MockProvider } from 'ng-mocks';
import { AccountService } from '@shared/services/account/account.service';
import { AUTH_KEY } from '@shared/services/http-v2/http-v2.service';
import { StorageService } from '@shared/services/storage/storage.service';
import { LegacySessionService } from './legacy-session.service';

describe('LegacySessionService', () => {
	let isAccountLoggedIn: boolean;
	let storedValuesByKey: Record<string, string | undefined>;

	beforeEach(() => {
		isAccountLoggedIn = false;
		storedValuesByKey = {};
		TestBed.configureTestingModule({
			providers: [
				LegacySessionService,
				MockProvider(AccountService, {
					isLoggedIn: () => isAccountLoggedIn,
				}),
				MockProvider(StorageService, {
					local: {
						get: (storageKey: string) => storedValuesByKey[storageKey],
					},
				} as Partial<StorageService>),
			],
		});
	});

	it('should report the logged-in state of the old account service', () => {
		const legacySessionService = TestBed.inject(LegacySessionService);

		expect(legacySessionService.isLoggedIn()).toBeFalse();
		isAccountLoggedIn = true;

		expect(legacySessionService.isLoggedIn()).toBeTrue();
	});

	it('should read the auth token the old app stored', () => {
		storedValuesByKey[AUTH_KEY] = 'stored-auth-token';

		expect(TestBed.inject(LegacySessionService).readAuthToken()).toBe(
			'stored-auth-token',
		);
	});

	it('should return null when no auth token is stored', () => {
		expect(TestBed.inject(LegacySessionService).readAuthToken()).toBeNull();
	});

	it('should return null when the stored auth token is empty', () => {
		storedValuesByKey[AUTH_KEY] = '';

		expect(TestBed.inject(LegacySessionService).readAuthToken()).toBeNull();
	});
});
