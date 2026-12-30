import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { RecordConversionActionsComponent } from './record-conversion-actions.component';

describe('RecordConversionActionsComponent', () => {
	beforeEach(async () => {
		await MockBuilder(RecordConversionActionsComponent);
	});

	function render(needsSupport = false) {
		return MockRender(RecordConversionActionsComponent, { needsSupport });
	}

	function contactSupportLink(): HTMLAnchorElement | undefined {
		return ngMocks.find('.contact-support-link', null)?.nativeElement;
	}

	it('offers to try again', () => {
		render();

		expect(ngMocks.find('.retry-button').nativeElement.textContent.trim()).toBe(
			'Try again',
		);
	});

	it('emits retry when try again is clicked', () => {
		const fixture = render();
		const retry = spyOn(fixture.point.componentInstance.retry, 'emit');

		ngMocks.click('.retry-button');

		expect(retry).toHaveBeenCalledTimes(1);
	});

	it('does not offer support until it is needed', () => {
		render(false);

		expect(contactSupportLink()).toBeUndefined();
	});

	it('links to a new support ticket in the same tab once support is needed', () => {
		render(true);

		expect(contactSupportLink().textContent.trim()).toBe('Contact support');
		expect(contactSupportLink().href).toBe(
			'https://permanent.zohodesk.com/portal/en/newticket',
		);

		expect(contactSupportLink().target).toBe('');
	});

	for (const eventName of ['click', 'mousedown', 'touchstart', 'touchend']) {
		it(`keeps a ${eventName} from reaching the row`, () => {
			const fixture = render(true);
			const rowListener = jasmine.createSpy('rowListener');
			fixture.nativeElement.addEventListener(eventName, rowListener);
			const event = new Event(eventName, { bubbles: true, cancelable: true });
			event.preventDefault();

			contactSupportLink().dispatchEvent(event);

			expect(rowListener).not.toHaveBeenCalled();
		});
	}
});
