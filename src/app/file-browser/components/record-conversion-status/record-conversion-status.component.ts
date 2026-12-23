import { Component, computed, input } from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import {
	faExclamationCircle,
	faHourglassHalf,
} from '@fortawesome/free-solid-svg-icons';
import {
	RecordPreviewState,
	UnreadyPreviewState,
} from '@models/record-preview-state';

@Component({
	selector: 'pr-record-conversion-status',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './record-conversion-status.component.html',
	styleUrls: ['./record-conversion-status.component.scss'],
})
export class RecordConversionStatusComponent {
	previewState = input.required<UnreadyPreviewState>();
	needsSupport = input(false);

	readonly isPreparing = computed(
		() => this.previewState() === RecordPreviewState.Preparing,
	);
	readonly hasFailed = computed(
		() => this.previewState() === RecordPreviewState.Failed,
	);

	readonly processingIcon = faHourglassHalf;
	readonly failedIcon = faExclamationCircle;
}
