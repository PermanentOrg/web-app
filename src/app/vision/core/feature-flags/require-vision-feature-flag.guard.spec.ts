import { TestBed } from '@angular/core/testing';
import { Route, UrlSegment } from '@angular/router';
import { MockProvider } from 'ng-mocks';
import { LegacyFeatureFlagsService } from '../legacy/legacy-feature-flags.service';
import { requireVisionFeatureFlag } from './require-vision-feature-flag.guard';

describe('requireVisionFeatureFlag', () => {
	let enabledFeatureFlagNames: string[];
	let markFeatureFlagsAsReady: () => void;

	beforeEach(() => {
		enabledFeatureFlagNames = [];
		const featureFlagsReady = new Promise<void>((resolve) => {
			markFeatureFlagsAsReady = resolve;
		});
		TestBed.configureTestingModule({
			providers: [
				MockProvider(LegacyFeatureFlagsService, {
					whenReady: async () => {
						await featureFlagsReady;
					},
					isEnabled: (featureFlagName: string) =>
						enabledFeatureFlagNames.includes(featureFlagName),
				}),
			],
		});
	});

	async function runGuard(featureFlagName: string) {
		return await TestBed.runInInjectionContext(
			async () =>
				await requireVisionFeatureFlag(featureFlagName)(
					{} as Route,
					[] as UrlSegment[],
				),
		);
	}

	it('should match only once the flags have loaded', async () => {
		let hasGuardSettled = false;
		const guardResult = runGuard('vision-flag').then((matches) => {
			hasGuardSettled = true;
			return matches;
		});
		await Promise.resolve();

		expect(hasGuardSettled).toBeFalse();

		enabledFeatureFlagNames = ['vision-flag'];
		markFeatureFlagsAsReady();

		expect(await guardResult).toBeTrue();
	});

	it('should not match when the flag is off', async () => {
		markFeatureFlagsAsReady();

		expect(await runGuard('vision-flag')).toBeFalse();
	});
});
