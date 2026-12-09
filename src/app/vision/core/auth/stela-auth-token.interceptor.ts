import {
	HttpErrorResponse,
	HttpInterceptorFn,
	HttpStatusCode,
} from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';
import { LEGACY_LOGIN_URL } from '../legacy/legacy-app-urls';
import { LegacySessionService } from '../legacy/legacy-session.service';
import { StelaApiUrlService } from '../stela/stela-api-url.service';

export const stelaAuthTokenInterceptor: HttpInterceptorFn = (request, next) => {
	if (!inject(StelaApiUrlService).isStelaApiUrl(request.url)) {
		return next(request);
	}
	const authToken = inject(LegacySessionService).readAuthToken();
	const router = inject(Router);
	const authenticatedRequest =
		authToken === null
			? request
			: request.clone({ setHeaders: { Authorization: `Bearer ${authToken}` } });

	return next(authenticatedRequest).pipe(
		catchError((requestError: unknown) => {
			if (
				requestError instanceof HttpErrorResponse &&
				requestError.status === HttpStatusCode.Unauthorized
			) {
				router.navigateByUrl(LEGACY_LOGIN_URL);
			}
			return throwError(() => requestError);
		}),
	);
};
