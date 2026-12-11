import { BreakpointObserver } from '@angular/cdk/layout';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { MatIconButton } from '@angular/material/button';
import {
	MatListItem,
	MatListItemIcon,
	MatListItemTitle,
	MatNavList,
} from '@angular/material/list';
import { MatSidenav, MatSidenavModule } from '@angular/material/sidenav';
import { MatToolbar } from '@angular/material/toolbar';
import {
	Router,
	RouterLink,
	RouterLinkActive,
	RouterOutlet,
	UrlTree,
} from '@angular/router';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { IconDefinition, faBars } from '@fortawesome/pro-regular-svg-icons';
import { map } from 'rxjs';
import { CurrentAccountFacade } from '../../account/current-account.facade';
import { LEGACY_ACCOUNT_SETTINGS_URL } from '../../legacy/legacy-app-urls';
import {
	MAIN_NAVIGATION_ITEMS,
	MainNavigationDestination,
} from '../main-navigation-items';
import { NavigationAccountMenuComponent } from '../navigation-account-menu/navigation-account-menu.component';

export const HANDSET_LAYOUT_MEDIA_QUERY = '(max-width: 959.98px)';

interface MainNavigationLink {
	label: string;
	icon: IconDefinition;
	kind: MainNavigationDestination['kind'];
	inAppLink: UrlTree | null;
	externalHref: string | null;
}

@Component({
	selector: 'pr-vision-shell',
	imports: [
		FaIconComponent,
		MatIconButton,
		MatListItem,
		MatListItemIcon,
		MatListItemTitle,
		MatNavList,
		MatSidenavModule,
		MatToolbar,
		NavigationAccountMenuComponent,
		RouterLink,
		RouterLinkActive,
		RouterOutlet,
	],
	templateUrl: './vision-shell.component.html',
	styleUrl: './vision-shell.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
	host: { class: 'pr-vision-theme' },
})
export class VisionShellComponent {
	private readonly router = inject(Router);
	protected readonly currentAccountFacade = inject(CurrentAccountFacade);

	protected readonly openNavigationMenuIcon = faBars;
	protected readonly accountSettingsLink = this.router.parseUrl(
		LEGACY_ACCOUNT_SETTINGS_URL,
	);

	protected readonly mainNavigationLinks: MainNavigationLink[] =
		MAIN_NAVIGATION_ITEMS.map((navigationItem) => {
			const isExternalPage =
				navigationItem.destination.kind === 'external-page';
			return {
				label: navigationItem.label,
				icon: navigationItem.icon,
				kind: navigationItem.destination.kind,
				inAppLink: isExternalPage
					? null
					: this.router.parseUrl(navigationItem.destination.url),
				externalHref: isExternalPage ? navigationItem.destination.url : null,
			};
		});

	protected readonly isHandsetLayout = toSignal(
		inject(BreakpointObserver)
			.observe(HANDSET_LAYOUT_MEDIA_QUERY)
			.pipe(map((breakpointState) => breakpointState.matches)),
		{ initialValue: false },
	);

	protected closeNavigationDrawerOnHandset(navigationDrawer: MatSidenav): void {
		if (this.isHandsetLayout()) {
			navigationDrawer.close();
		}
	}
}
