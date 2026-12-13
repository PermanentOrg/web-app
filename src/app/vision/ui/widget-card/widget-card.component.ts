import {
	ChangeDetectionStrategy,
	Component,
	input,
	output,
} from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import { IconDefinition } from '@fortawesome/pro-regular-svg-icons';
import { MatButton } from '@angular/material/button';
import { MatCard } from '@angular/material/card';
import { MatProgressBar } from '@angular/material/progress-bar';
import { WidgetLoadStatus } from '../../core/data-access/widget-load-state';

@Component({
	selector: 'pr-vision-widget-card',
	imports: [FaIconComponent, MatButton, MatCard, MatProgressBar],
	templateUrl: './widget-card.component.html',
	styleUrl: './widget-card.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class WidgetCardComponent {
	public readonly icon = input.required<IconDefinition>();
	public readonly heading = input.required<string>();
	public readonly subheading = input<string>('');
	public readonly loadStatus = input.required<WidgetLoadStatus>();
	public readonly errorMessage = input.required<string>();
	public readonly retryRequested = output();
}
