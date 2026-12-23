import { Component, input, output } from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faArrowsRotate, faHeadset } from '@fortawesome/pro-regular-svg-icons';
import { CONTACT_SUPPORT_URL } from '@shared/services/record-conversion/record-conversion.service';

@Component({
	selector: 'pr-record-conversion-actions',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './record-conversion-actions.component.html',
	styleUrls: ['./record-conversion-actions.component.scss'],
	host: {
		'(click)': '$event.stopPropagation()',
		'(mousedown)': '$event.stopPropagation()',
		'(touchstart)': '$event.stopPropagation()',
		'(touchend)': '$event.stopPropagation()',
	},
})
export class RecordConversionActionsComponent {
	needsSupport = input(false);

	retry = output<void>();

	readonly retryIcon = faArrowsRotate;
	readonly contactSupportIcon = faHeadset;
	readonly contactSupportUrl = CONTACT_SUPPORT_URL;
}
