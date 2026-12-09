import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { Routes } from '@angular/router';
import { CurrentAccountFacade } from './core/account/current-account.facade';
import { stelaAuthTokenInterceptor } from './core/auth/stela-auth-token.interceptor';
import { visionAuthenticatedGuard } from './core/auth/vision-authenticated.guard';

export const VISION_ROUTES: Routes = [
	{
		path: '',
		canActivate: [visionAuthenticatedGuard],
		providers: [
			provideHttpClient(withInterceptors([stelaAuthTokenInterceptor])),
			CurrentAccountFacade,
		],
		loadComponent: async () =>
			await import('./core/layout/vision-shell/vision-shell.component').then(
				(module) => module.VisionShellComponent,
			),
		children: [
			{
				path: '',
				loadComponent: async () =>
					await import('./domain/dashboard/feature/dashboard-page/dashboard-page.component').then(
						(module) => module.DashboardPageComponent,
					),
			},
		],
	},
];
