import { Inject, Injectable, Optional } from '@angular/core';
import { SecretsService } from '@shared/services/secrets/secrets.service';
import { FEATURE_FLAG_API, FeatureFlagApi } from '../types/feature-flag-api';

@Injectable({
	providedIn: 'root',
})
export class FeatureFlagService {
	private flags = new Map<string, boolean>();
	private loaded: Promise<void>;

	constructor(
		@Optional() @Inject(FEATURE_FLAG_API) private api: FeatureFlagApi,
		private secrets: SecretsService,
	) {
		this.loaded = this.fetchFromApi();
	}

	public async whenLoaded(): Promise<void> {
		return await this.loaded;
	}

	public async fetchFromApi(): Promise<void> {
		try {
			const flags = await this.api.getFeatureFlags();
			flags.forEach((flag) => this.set(flag.name, true));
		} catch {
			// Do nothing
		}
	}

	public set(flag: string, enabled: boolean): void {
		this.flags.set(flag, enabled);
	}

	public isEnabled(flag: string): boolean {
		return (
			(this.flags.has(flag) && this.flags.get(flag)) ||
			this.doesSecretExist(flag)
		);
	}

	private doesSecretExist(flag: string): boolean {
		try {
			return `${this.secrets.get(flag)}`.length > 0;
		} catch {
			return false;
		}
	}
}
