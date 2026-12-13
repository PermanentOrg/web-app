import { TestBed } from '@angular/core/testing';
import { MockProvider } from 'ng-mocks';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import { LegacyFeatureFlagsService } from './legacy-feature-flags.service';

describe('LegacyFeatureFlagsService', () => {
	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [
				LegacyFeatureFlagsService,
				MockProvider(FeatureFlagService, {
					whenReady: async () => {},
					isEnabled: (featureFlagName: string) =>
						featureFlagName === 'enabled-flag',
				}),
			],
		});
	});

	it('should wait for the old feature flag service to be ready', async () => {
		const featureFlagService = TestBed.inject(FeatureFlagService);
		spyOn(featureFlagService, 'whenReady').and.resolveTo();

		await TestBed.inject(LegacyFeatureFlagsService).whenReady();

		expect(featureFlagService.whenReady).toHaveBeenCalled();
	});

	it('should report the flags of the old feature flag service', () => {
		const legacyFeatureFlagsService = TestBed.inject(LegacyFeatureFlagsService);

		expect(legacyFeatureFlagsService.isEnabled('enabled-flag')).toBeTrue();
		expect(legacyFeatureFlagsService.isEnabled('other-flag')).toBeFalse();
	});
});
