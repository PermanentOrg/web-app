import { TestBed } from '@angular/core/testing';
import {
	ActivatedRouteSnapshot,
	GuardResult,
	MaybeAsync,
	Router,
	RouterStateSnapshot,
	UrlTree,
	provideRouter,
} from '@angular/router';
import { MockProvider } from 'ng-mocks';
import { LEGACY_LOGIN_URL } from '../legacy/legacy-app-urls';
import { LegacySessionService } from '../legacy/legacy-session.service';
import { visionAuthenticatedGuard } from './vision-authenticated.guard';

describe('visionAuthenticatedGuard', () => {
	let isSessionLoggedIn: boolean;

	beforeEach(() => {
		isSessionLoggedIn = false;
		TestBed.configureTestingModule({
			providers: [
				provideRouter([]),
				MockProvider(LegacySessionService, {
					isLoggedIn: () => isSessionLoggedIn,
				}),
			],
		});
	});

	function runGuard(): MaybeAsync<GuardResult> {
		return TestBed.runInInjectionContext(
			(): MaybeAsync<GuardResult> =>
				visionAuthenticatedGuard(
					{} as ActivatedRouteSnapshot,
					{} as RouterStateSnapshot,
				),
		);
	}

	it('should let a logged-in account through', () => {
		isSessionLoggedIn = true;

		expect(runGuard()).toBeTrue();
	});

	it('should send a logged-out visitor to the old login page', () => {
		const guardResult = runGuard();

		expect(guardResult).toBeInstanceOf(UrlTree);
		expect(TestBed.inject(Router).serializeUrl(guardResult as UrlTree)).toBe(
			LEGACY_LOGIN_URL,
		);
	});
});
