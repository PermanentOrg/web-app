import { inject } from '@angular/core';
import { CanMatchFn } from '@angular/router';
import { LegacyFeatureFlagsService } from '../legacy/legacy-feature-flags.service';

export function requireVisionFeatureFlag(featureFlagName: string): CanMatchFn {
	return async () => {
		const legacyFeatureFlagsService = inject(LegacyFeatureFlagsService);
		await legacyFeatureFlagsService.whenReady();
		return legacyFeatureFlagsService.isEnabled(featureFlagName);
	};
}
