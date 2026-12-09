import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { LEGACY_PRIVATE_FILES_URL } from '../../legacy/legacy-app-urls';
import { BackToLegacyAppLinkComponent } from './back-to-legacy-app-link.component';

describe('BackToLegacyAppLinkComponent', () => {
	beforeEach(async () => {
		await MockBuilder(BackToLegacyAppLinkComponent);
	});

	it('should link back to the private files of the old app', () => {
		MockRender(BackToLegacyAppLinkComponent);

		const backLink = ngMocks.find('a');

		expect(ngMocks.formatText(backLink)).toBe('I want to go back');
		expect(ngMocks.input(backLink, 'routerLink')).toBe(
			LEGACY_PRIVATE_FILES_URL,
		);
	});
});
