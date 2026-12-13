import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButton } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { LEGACY_PRIVATE_FILES_URL } from '../../legacy/legacy-app-urls';

@Component({
	selector: 'pr-vision-back-to-legacy-app-link',
	imports: [MatButton, RouterLink],
	template: `<a matButton="outlined" [routerLink]="legacyPrivateFilesUrl"
		>I want to go back</a
	>`,
	styleUrl: './back-to-legacy-app-link.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BackToLegacyAppLinkComponent {
	protected readonly legacyPrivateFilesUrl = LEGACY_PRIVATE_FILES_URL;
}
