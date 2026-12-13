import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { LEGACY_LOGIN_URL } from '../legacy/legacy-app-urls';
import { LegacySessionService } from '../legacy/legacy-session.service';

export const visionAuthenticatedGuard: CanActivateFn = () =>
	inject(LegacySessionService).isLoggedIn()
		? true
		: inject(Router).parseUrl(LEGACY_LOGIN_URL);
