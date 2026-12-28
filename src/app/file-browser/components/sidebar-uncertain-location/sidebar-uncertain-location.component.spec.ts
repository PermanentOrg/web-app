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

	const prompts = (): HTMLElement[] =>
		Array.from(fixture.nativeElement.querySelectorAll('pr-sidebar-add-prompt'));

	const promptLabels = (): string[] =>
		prompts().map((prompt) => prompt.textContent.trim());

	const clickPrompt = (label: string): void => {
		prompts()
			.find((prompt) => prompt.textContent.trim() === label)
			.querySelector('button')
			.click();
		fixture.detectChanges();
	};

	const placeText = (): string =>
		query('.pr-sidebar-uncertain-location-place-value')?.textContent.trim();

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

	it('should invite an editor to add coordinates and a place', () => {
		render(null, true);

		expect(promptLabels()).toEqual([
			'Add coordinates…',
			'Add a place or address…',
		]);
	});

	it('should keep inviting an editor to add a place once coordinates are saved', () => {
		render({ ...LISBON }, true);

		expect(promptLabels()).toEqual(['Add a place or address…']);
	});

	it('should stop inviting an editor to add a place once one is saved', () => {
		render({ city: 'Lisbon' }, true);

		expect(promptLabels()).toEqual(['Add coordinates…']);
	});

	it('should show a saved place and address on one line', () => {
		render(
			{ name: 'Cabo da Roca', city: 'Colares', country: 'Portugal' },
			false,
		);

		expect(placeText()).toBe('Cabo da Roca, Colares, Portugal');
	});

	it('should show a saved place alongside saved coordinates', () => {
		render({ ...LISBON, name: 'Cabo da Roca' }, false);

		expect(placeText()).toBe('Cabo da Roca');
		expect(query('.pr-sidebar-coordinates-value')).not.toBeNull();
		expect(query('pr-static-map')).not.toBeNull();
	});

	it('should say a place is unknown in place of its address', () => {
		render({ city: 'Lisbon', locationPrecision: 'unknown' }, false);

		expect(placeText()).toBe('Unknown place and address');
	});

	it('should say a place is unknown even with no address saved', () => {
		render({ locationPrecision: 'unknown' }, false);

		expect(placeText()).toBe('Unknown place and address');
		expect(query('.pr-sidebar-uncertain-location-empty')).toBeNull();
	});

	it('should ask for the place when an editor edits a saved place', () => {
		let placeRequests = 0;
		fixture.componentInstance.placeRequested.subscribe(
			() => (placeRequests += 1),
		);
		render({ name: 'Cabo da Roca' }, true);

		click('.pr-sidebar-uncertain-location-place-edit');

		expect(placeRequests).toBe(1);
	});

	it('should not offer to edit a saved place to someone who cannot edit', () => {
		render({ name: 'Cabo da Roca' }, false);

		expect(query('.pr-sidebar-uncertain-location-place-edit')).toBeNull();
	});

	it('should invite someone who cannot edit to add nothing', () => {
		render(null, false);

		expect(promptLabels()).toEqual([]);
	});

	it('should ask for a place when the place prompt is clicked', () => {
		let placeRequests = 0;
		fixture.componentInstance.placeRequested.subscribe(
			() => (placeRequests += 1),
		);
		render(null, true);

		clickPrompt('Add a place or address…');

		expect(placeRequests).toBe(1);
	});

	it('should show saved coordinates', () => {
		render({ ...LISBON }, false);

		expect(query('.pr-sidebar-coordinates-value').textContent.trim()).toBe(
			'38.7079 N, 9.4001 W',
		);
	});

	it('should say a location is missing to someone who cannot add one', () => {
		render(null, false);

		expect(
			query('.pr-sidebar-uncertain-location-empty').textContent.trim(),
		).toBe('No location');
	});

	it('should not say a location is missing to an editor', () => {
		render(null, true);

		expect(query('.pr-sidebar-uncertain-location-empty')).toBeNull();
	});

	it('should not say a location is missing when coordinates are saved', () => {
		render({ ...LISBON }, false);

		expect(query('.pr-sidebar-uncertain-location-empty')).toBeNull();
	});

	it('should not say a location is missing when a place is saved', () => {
		render({ city: 'Lisbon' }, false);

		expect(query('.pr-sidebar-uncertain-location-empty')).toBeNull();
	});

	it('should not say a location is missing when only a place name is saved', () => {
		render({ name: "Grandma's house" }, false);

		expect(query('.pr-sidebar-uncertain-location-empty')).toBeNull();
	});

	it('should say a location is missing when its fields are blank', () => {
		render({ name: '   ', city: '' }, false);

		expect(query('.pr-sidebar-uncertain-location-empty')).not.toBeNull();
	});

	it('should show a map of saved coordinates', () => {
		render({ ...LISBON }, true);

		expect(query('pr-static-map')).not.toBeNull();
	});

	it('should leave out the map without coordinates, even with an address', () => {
		render({ city: 'Lisbon' }, true);

		expect(query('pr-static-map')).toBeNull();
	});

	it('should ask to choose coordinates on the map when the map is clicked', () => {
		let mapRequests = 0;
		fixture.componentInstance.coordinatesMapRequested.subscribe(
			() => (mapRequests += 1),
		);
		render({ ...LISBON }, true);

		click('.pr-sidebar-uncertain-location-map');

		expect(mapRequests).toBe(1);
	});

	it('should keep the map out of reach of someone who cannot edit', () => {
		render({ ...LISBON }, false);

		expect(
			query<HTMLButtonElement>('.pr-sidebar-uncertain-location-map').disabled,
		).toBeTrue();
	});

	it('should pass on coordinates typed into the sidebar', () => {
		const changes: Array<Coordinates | null> = [];
		fixture.componentInstance.coordinatesChange.subscribe((coordinates) =>
			changes.push(coordinates),
		);
		render(null, true);
		clickPrompt('Add coordinates…');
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
		clickPrompt('Add coordinates…');

		click('.pr-sidebar-coordinates-map');

		expect(mapRequests).toBe(1);
	});

	it('should stop editing coordinates when another item is selected', () => {
		render(null, true);
		clickPrompt('Add coordinates…');

		fixture.componentRef.setInput('itemId', 2);
		fixture.detectChanges();

		expect(query('.pr-sidebar-coordinates-editor')).toBeNull();
	});
});
