import { Injectable, inject } from '@angular/core';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';

@Injectable({ providedIn: 'root' })
export class LegacyFeatureFlagsService {
	private readonly featureFlagService = inject(FeatureFlagService);

	public async whenReady(): Promise<void> {
		await this.featureFlagService.whenReady();
	}

	public isEnabled(featureFlagName: string): boolean {
		return this.featureFlagService.isEnabled(featureFlagName);
	}
}
