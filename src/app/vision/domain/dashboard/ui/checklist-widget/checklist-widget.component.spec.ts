import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { WidgetLoadState } from '../../../../core/data-access/widget-load-state';
import { WidgetCardComponent } from '../../../../ui/widget-card/widget-card.component';
import { ChecklistItem } from '../../data-access/checklist-item';
import {
	ChecklistWidgetComponent,
	describeChecklistProgress,
} from './checklist-widget.component';

describe('describeChecklistProgress', () => {
	it('should celebrate when every item is done', () => {
		expect(describeChecklistProgress(7, 7).heading).toBe('All done! 🎉');
	});

	it('should cheer once half the items are done', () => {
		expect(describeChecklistProgress(4, 7).heading).toBe('Halfway there! 🔥');
	});

	it('should invite a start when fewer than half are done', () => {
		expect(describeChecklistProgress(1, 7).heading).toBe("Let's get started");
		expect(describeChecklistProgress(0, 0).heading).toBe("Let's get started");
	});
});

describe('ChecklistWidgetComponent', () => {
	beforeEach(async () => {
		await MockBuilder(ChecklistWidgetComponent).keep(WidgetCardComponent);
	});

	function renderChecklistWidget(
		checklistLoadState: WidgetLoadState<ChecklistItem[]>,
	) {
		return MockRender(ChecklistWidgetComponent, { checklistLoadState });
	}

	it('should list the completed items first and mark them as done', () => {
		renderChecklistWidget({
			status: 'ready',
			value: [
				{ id: 'firstUpload', title: 'Upload a file', completed: false },
				{ id: 'archiveCreated', title: 'Create an archive', completed: true },
				{ id: 'legacyContact', title: 'Add a contact', completed: false },
			],
		});

		expect(
			ngMocks
				.findAll('.checklist__item-title')
				.map((itemTitle) => ngMocks.formatText(itemTitle)),
		).toEqual(['Create an archive', 'Upload a file', 'Add a contact']);

		expect(ngMocks.findAll('.checklist__item--completed').length).toBe(1);
		expect(
			ngMocks.formatText(ngMocks.find('.checklist__item--completed')),
		).toContain('Done');
	});

	it('should sum up the progress in the heading', () => {
		renderChecklistWidget({
			status: 'ready',
			value: [
				{ id: 'archiveCreated', title: 'Create an archive', completed: true },
				{ id: 'firstUpload', title: 'Upload a file', completed: false },
			],
		});

		expect(ngMocks.formatText(ngMocks.find('h2'))).toBe('Halfway there! 🔥');
	});

	it('should use a neutral heading while loading', () => {
		renderChecklistWidget({ status: 'loading' });

		expect(ngMocks.formatText(ngMocks.find('h2'))).toBe('Your checklist');
		expect(ngMocks.findAll('.checklist__item').length).toBe(0);
	});
});
