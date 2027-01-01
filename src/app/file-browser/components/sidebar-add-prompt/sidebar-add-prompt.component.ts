import { Component, input, output } from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faPlus } from '@fortawesome/pro-regular-svg-icons';

@Component({
	selector: 'pr-sidebar-add-prompt',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './sidebar-add-prompt.component.html',
	styleUrls: ['./sidebar-add-prompt.component.scss'],
})
export class SidebarAddPromptComponent {
	label = input.required<string>();

	add = output<void>();

	readonly addIcon = faPlus;
}
