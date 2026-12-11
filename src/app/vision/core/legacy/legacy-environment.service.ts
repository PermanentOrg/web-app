import { Injectable, inject } from '@angular/core';
import { environment } from '@root/environments/environment';
import { SecretsService } from '@shared/services/secrets/secrets.service';

const STELA_DOMAIN_SECRET_NAME = 'STELA_DOMAIN';

@Injectable({ providedIn: 'root' })
export class LegacyEnvironmentService {
	private readonly secretsService = inject(SecretsService);

	public readStelaApiBaseUrl(): string {
		const stelaDomain: string =
			this.secretsService.get(STELA_DOMAIN_SECRET_NAME) ?? '';
		const stelaApiDomain =
			stelaDomain.length > 0 ? stelaDomain : environment.apiUrl;
		return `${stelaApiDomain}/v2`;
	}
}
