import { Injectable, inject } from '@angular/core';
import { LegacyEnvironmentService } from '../legacy/legacy-environment.service';

@Injectable({ providedIn: 'root' })
export class StelaApiUrlService {
	private readonly stelaApiBaseUrl = inject(
		LegacyEnvironmentService,
	).readStelaApiBaseUrl();

	public buildStelaApiUrl(endpointPath: `/${string}`): string {
		return `${this.stelaApiBaseUrl}${endpointPath}`;
	}

	public isStelaApiUrl(requestUrl: string): boolean {
		return requestUrl.startsWith(`${this.stelaApiBaseUrl}/`);
	}
}
