import { faListCheck } from '@fortawesome/pro-regular-svg-icons';
import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { WidgetLoadStatus } from '../../core/data-access/widget-load-state';
import { WidgetCardComponent } from './widget-card.component';

describe('WidgetCardComponent', () => {
	beforeEach(async () => {
		await MockBuilder(WidgetCardComponent);
	});

	function renderWidgetCard(
		loadStatus: WidgetLoadStatus,
		retryRequested = jasmine.createSpy('retryRequested'),
	) {
		return MockRender(
			`<pr-vision-widget-card
				[icon]="icon"
				heading="My heading"
				subheading="My subheading"
				[loadStatus]="loadStatus"
				errorMessage="Something broke."
				(retryRequested)="retryRequested()"
			><p class="projected-content">Widget body</p></pr-vision-widget-card>`,
			{ icon: faListCheck, loadStatus, retryRequested },
		);
	}

	it('should show the heading, subheading and content once ready', () => {
		renderWidgetCard('ready');

		expect(ngMocks.formatText(ngMocks.find('h2'))).toBe('My heading');
		expect(ngMocks.formatText(ngMocks.find('.widget-card__subheading'))).toBe(
			'My subheading',
		);

		expect(ngMocks.findAll('.projected-content').length).toBe(1);
	});

	it('should show a progress bar instead of the content while loading', () => {
		renderWidgetCard('loading');

		expect(ngMocks.findAll('mat-progress-bar').length).toBe(1);
		expect(ngMocks.findAll('.projected-content').length).toBe(0);
	});

	it('should show the error and ask for a retry when the load failed', () => {
		const retryRequested = jasmine.createSpy('retryRequested');
		renderWidgetCard('error', retryRequested);

		expect(ngMocks.formatText(ngMocks.find('[role="alert"] p'))).toBe(
			'Something broke.',
		);

		expect(ngMocks.findAll('.projected-content').length).toBe(0);

		ngMocks.click('[role="alert"] button');

		expect(retryRequested).toHaveBeenCalled();
	});
});
