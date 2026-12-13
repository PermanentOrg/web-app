import { DefaultUrlSerializer } from '@angular/router';
import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { CurrentAccount } from '../../account/current-account';
import { WidgetLoadState } from '../../data-access/widget-load-state';
import {
	ACCOUNT_NAME_FALLBACK,
	NavigationAccountMenuComponent,
} from './navigation-account-menu.component';

describe('NavigationAccountMenuComponent', () => {
	beforeEach(async () => {
		await MockBuilder(NavigationAccountMenuComponent);
	});

	function renderAccountMenu(
		currentAccountLoadState: WidgetLoadState<CurrentAccount>,
	) {
		return MockRender(NavigationAccountMenuComponent, {
			currentAccountLoadState,
			accountSettingsLink: new DefaultUrlSerializer().parse(
				'/app/(private//dialog:account)',
			),
		});
	}

	function readShownName(): string {
		return ngMocks.formatText(ngMocks.find('.navigation-account-menu__name'));
	}

	it('should show the full name and email of the account', () => {
		renderAccountMenu({
			status: 'ready',
			value: {
				fullName: 'Ada Lovelace',
				primaryEmail: { address: 'ada@example.org' },
			},
		});

		expect(readShownName()).toBe('Ada Lovelace');
		expect(
			ngMocks.formatText(ngMocks.find('.navigation-account-menu__email')),
		).toBe('ada@example.org');
	});

	it('should show the email as the name when the account has no name', () => {
		renderAccountMenu({
			status: 'ready',
			value: { fullName: '  ', primaryEmail: { address: 'ada@example.org' } },
		});

		expect(readShownName()).toBe('ada@example.org');
	});

	it('should show a placeholder name while the account loads', () => {
		renderAccountMenu({ status: 'loading' });

		expect(readShownName()).toBe(ACCOUNT_NAME_FALLBACK);
		expect(ngMocks.findAll('.navigation-account-menu__email').length).toBe(0);
	});
});
