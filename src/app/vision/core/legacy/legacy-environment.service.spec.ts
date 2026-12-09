import { TestBed } from '@angular/core/testing';
import { MockProvider } from 'ng-mocks';
import { environment } from '@root/environments/environment';
import { SecretsService } from '@shared/services/secrets/secrets.service';
import { LegacyEnvironmentService } from './legacy-environment.service';

describe('LegacyEnvironmentService', () => {
	function setUpWithStelaDomainSecret(stelaDomainSecret: string | undefined) {
		TestBed.configureTestingModule({
			providers: [
				LegacyEnvironmentService,
				MockProvider(SecretsService, {
					get: (secretName: string) =>
						secretName === 'STELA_DOMAIN' ? stelaDomainSecret : undefined,
				}),
			],
		});
		return TestBed.inject(LegacyEnvironmentService);
	}

	it('should use the stela domain secret when it is set', () => {
		const legacyEnvironmentService = setUpWithStelaDomainSecret(
			'https://stela.example.org/api',
		);

		expect(legacyEnvironmentService.readStelaApiBaseUrl()).toBe(
			'https://stela.example.org/api/v2',
		);
	});

	it('should fall back to the environment api url when the secret is empty', () => {
		const legacyEnvironmentService = setUpWithStelaDomainSecret('');

		expect(legacyEnvironmentService.readStelaApiBaseUrl()).toBe(
			`${environment.apiUrl}/v2`,
		);
	});

	it('should fall back to the environment api url when the secret is missing', () => {
		const legacyEnvironmentService = setUpWithStelaDomainSecret(undefined);

		expect(legacyEnvironmentService.readStelaApiBaseUrl()).toBe(
			`${environment.apiUrl}/v2`,
		);
	});
});
