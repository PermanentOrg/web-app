import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { BackToLegacyAppLinkComponent } from '../../../../core/layout/back-to-legacy-app-link/back-to-legacy-app-link.component';
import { DashboardFacade } from '../../data-access/dashboard.facade';
import { ArchiveListWidgetComponent } from '../../ui/archive-list-widget/archive-list-widget.component';
import { ChecklistWidgetComponent } from '../../ui/checklist-widget/checklist-widget.component';

@Component({
	selector: 'pr-vision-dashboard-page',
	imports: [
		ArchiveListWidgetComponent,
		BackToLegacyAppLinkComponent,
		ChecklistWidgetComponent,
	],
	providers: [DashboardFacade],
	templateUrl: './dashboard-page.component.html',
	styleUrl: './dashboard-page.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DashboardPageComponent {
	protected readonly dashboardFacade = inject(DashboardFacade);
}
