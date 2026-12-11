import { signal } from '@angular/core';
import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { WidgetLoadState } from '../../../../core/data-access/widget-load-state';
import { ChecklistItem } from '../../data-access/checklist-item';
import { DashboardFacade } from '../../data-access/dashboard.facade';
import { OwnedArchiveListItem } from '../../data-access/owned-archive';
import { DashboardPageComponent } from './dashboard-page.component';

describe('DashboardPageComponent', () => {
	const ownedArchivesLoadState = signal<
		WidgetLoadState<OwnedArchiveListItem[]>
	>({ status: 'loading' });
	const checklistLoadState = signal<WidgetLoadState<ChecklistItem[]>>({
		status: 'error',
	});
	let reloadOwnedArchives: jasmine.Spy;
	let reloadChecklist: jasmine.Spy;

	beforeEach(async () => {
		reloadOwnedArchives = jasmine.createSpy('reloadOwnedArchives');
		reloadChecklist = jasmine.createSpy('reloadChecklist');
		await MockBuilder(DashboardPageComponent).mock(DashboardFacade, {
			ownedArchivesLoadState: ownedArchivesLoadState.asReadonly(),
			checklistLoadState: checklistLoadState.asReadonly(),
			reloadOwnedArchives,
			reloadChecklist,
		});
	});

	it('should show the page title', () => {
		MockRender(DashboardPageComponent);

		expect(ngMocks.formatText(ngMocks.find('h1'))).toBe('My Dashboard');
	});

	it('should hand the facade load states to the widgets', () => {
		MockRender(DashboardPageComponent);

		expect(
			ngMocks.input('pr-vision-archive-list-widget', 'ownedArchivesLoadState'),
		).toEqual({ status: 'loading' });

		expect(
			ngMocks.input('pr-vision-checklist-widget', 'checklistLoadState'),
		).toEqual({ status: 'error' });
	});

	it('should reload what a widget asks to retry', () => {
		MockRender(DashboardPageComponent);

		ngMocks.output('pr-vision-archive-list-widget', 'retryRequested').emit();
		ngMocks.output('pr-vision-checklist-widget', 'retryRequested').emit();

		expect(reloadOwnedArchives).toHaveBeenCalled();
		expect(reloadChecklist).toHaveBeenCalled();
	});
});
