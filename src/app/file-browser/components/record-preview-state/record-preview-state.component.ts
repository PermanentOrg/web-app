import { Component, computed, input, output } from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faArrowsRotate } from '@fortawesome/pro-regular-svg-icons';
import {
	RecordPreviewState,
	UnreadyPreviewState,
} from '@models/record-preview-state';
import { CONTACT_SUPPORT_URL } from '@shared/services/record-conversion/record-conversion.service';

interface PreviewStateContent {
	iconUrl: string;
	heading: string;
	body: string;
	helpLinkText: string;
	helpLinkUrl: string;
}

const PREVIEW_STATE_CONTENT: Record<UnreadyPreviewState, PreviewStateContent> =
	{
		[RecordPreviewState.Preparing]: {
			iconUrl: 'assets/svg/record-preview-state/preparing.svg',
			heading: "We're still preparing this file to view",
			body: "Your original file is stored and safe. We're making a copy you can read in the browser, which usually takes a few minutes and can take longer after a large upload.",
			helpLinkText: 'What does it mean when my file is processing?',
			helpLinkUrl:
				'https://permanent.zohodesk.com/portal/en/kb/articles/what-does-it-mean-when-my-file-is-processing',
		},
		[RecordPreviewState.Unavailable]: {
			iconUrl: 'assets/svg/record-preview-state/unavailable.svg',
			heading: "This file is stored, but we can't show it here",
			body: "This isn't a format we can make a viewable copy of. Your original is kept exactly as you uploaded it and you can download it any time.",
			helpLinkText: 'Which files can Permanent preview?',
			helpLinkUrl:
				'https://permanent.zohodesk.com/portal/en/kb/articles/file-types-that-we-accept-and-support',
		},
		[RecordPreviewState.Failed]: {
			iconUrl: 'assets/svg/record-preview-state/failed.svg',
			heading: "We couldn't make a copy of this file to view",
			body: "Something went wrong while preparing it. This doesn't affect your original, which is stored exactly as you uploaded it. Download it to check it opens on your device.",
			helpLinkText: 'Get help with this file',
			helpLinkUrl: CONTACT_SUPPORT_URL,
		},
	};

@Component({
	selector: 'pr-record-preview-state',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './record-preview-state.component.html',
	styleUrls: ['./record-preview-state.component.scss'],
})
export class RecordPreviewStateComponent {
	previewState = input.required<UnreadyPreviewState>();
	fileExtension = input<string | undefined>();
	canDownload = input(true);
	canRetry = input(false);

	downloadOriginal = output<void>();
	retry = output<void>();

	readonly retryIcon = faArrowsRotate;

	readonly content = computed(() => PREVIEW_STATE_CONTENT[this.previewState()]);
	readonly isUnavailable = computed(
		() => this.previewState() === RecordPreviewState.Unavailable,
	);
	readonly showsRetry = computed(
		() => this.canRetry() && this.previewState() === RecordPreviewState.Failed,
	);
	readonly showsExtensionOnIcon = computed(
		() => this.isUnavailable() && !!this.fileExtension(),
	);
}
