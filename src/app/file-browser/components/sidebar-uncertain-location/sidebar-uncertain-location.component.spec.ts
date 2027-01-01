import { ComponentFixture, TestBed } from '@angular/core/testing';
import { LocnVOData } from '@models';
import { Coordinates } from '@shared/utilities/coordinates';
import { SidebarUncertainLocationComponent } from './sidebar-uncertain-location.component';

const LISBON = { latitude: 38.70786, longitude: -9.400139 };

describe('SidebarUncertainLocationComponent', () => {
	let fixture: ComponentFixture<SidebarUncertainLocationComponent>;

	const render = (location: LocnVOData | null, canEdit: boolean): void => {
		fixture.componentRef.setInput('location', location);
		fixture.componentRef.setInput('canEdit', canEdit);
		fixture.detectChanges();
	};

	const query = <T extends HTMLElement>(selector: string): T =>
		fixture.nativeElement.querySelector(selector);

	const click = (selector: string): void => {
		query<HTMLButtonElement>(selector).click();
		fixture.detectChanges();
	};

	beforeEach(async () => {
		await TestBed.configureTestingModule({
			imports: [SidebarUncertainLocationComponent],
		}).compileComponents();

		fixture = TestBed.createComponent(SidebarUncertainLocationComponent);
	});

	it('should invite an editor to add coordinates', () => {
		render(null, true);

		expect(query('pr-sidebar-add-prompt').textContent).toContain(
			'Add coordinates…',
		);
	});

	it('should show saved coordinates', () => {
		render({ ...LISBON }, false);

		expect(query('.pr-sidebar-coordinates-value').textContent.trim()).toBe(
			'38.7079 N, 9.4001 W',
		);
	});

	it('should pass on coordinates typed into the sidebar', () => {
		const changes: Array<Coordinates | null> = [];
		fixture.componentInstance.coordinatesChange.subscribe((coordinates) =>
			changes.push(coordinates),
		);
		render(null, true);
		click('pr-sidebar-add-prompt button');
		const input = query<HTMLInputElement>('.pr-sidebar-coordinates-input');
		input.value = '38.70786, -9.400139';
		input.dispatchEvent(new Event('input'));
		fixture.detectChanges();

		click('.pr-sidebar-coordinates-submit');

		expect(changes).toEqual([LISBON]);
	});

	it('should pass on a request to choose coordinates on the map', () => {
		let mapRequests = 0;
		fixture.componentInstance.coordinatesMapRequested.subscribe(
			() => (mapRequests += 1),
		);
		render(null, true);
		click('pr-sidebar-add-prompt button');

		click('.pr-sidebar-coordinates-map');

		expect(mapRequests).toBe(1);
	});

	it('should stop editing coordinates when another item is selected', () => {
		render(null, true);
		click('pr-sidebar-add-prompt button');

		fixture.componentRef.setInput('itemId', 2);
		fixture.detectChanges();

		expect(query('.pr-sidebar-coordinates-editor')).toBeNull();
	});
});
