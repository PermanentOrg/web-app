import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
} from '@angular/core';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { RouterLink, UrlTree } from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { faCaretUp, faGear, faUser } from '@fortawesome/pro-regular-svg-icons';
import { CurrentAccount } from '../../account/current-account';
import { WidgetLoadState } from '../../data-access/widget-load-state';

export const ACCOUNT_NAME_FALLBACK = 'Your account';

@Component({
	selector: 'pr-vision-navigation-account-menu',
	imports: [FaIconComponent, MatMenu, MatMenuItem, MatMenuTrigger, RouterLink],
	templateUrl: './navigation-account-menu.component.html',
	styleUrl: './navigation-account-menu.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NavigationAccountMenuComponent {
	public readonly currentAccountLoadState =
		input.required<WidgetLoadState<CurrentAccount>>();
	public readonly accountSettingsLink = input.required<UrlTree>();

	protected readonly avatarIcon = faUser;
	protected readonly caretIcon = faCaretUp;
	protected readonly accountSettingsIcon = faGear;

	private readonly loadedAccount = computed(() => {
		const currentAccountLoadState = this.currentAccountLoadState();
		return currentAccountLoadState.status === 'ready'
			? currentAccountLoadState.value
			: undefined;
	});

	protected readonly emailAddress = computed(
		() => this.loadedAccount()?.primaryEmail.address,
	);

	protected readonly displayName = computed(() => {
		const trimmedFullName = this.loadedAccount()?.fullName?.trim();
		if (trimmedFullName !== undefined && trimmedFullName !== '') {
			return trimmedFullName;
		}
		return this.emailAddress() ?? ACCOUNT_NAME_FALLBACK;
	});
}
