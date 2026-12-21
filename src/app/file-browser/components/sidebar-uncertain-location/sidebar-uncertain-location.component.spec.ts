import { DebugElement } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { LocnVOData } from '@models';
import { Coordinates } from '@shared/utilities/coordinates';
import { PlaceSuggestion } from '@shared/services/google-places/google-places.service';
import { SidebarPlaceSearchComponent } from '@fileBrowser/components/sidebar-place-search/sidebar-place-search.component';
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

	it('should not offer to edit a saved place to someone who cannot edit', () => {
		render({ name: 'Cabo da Roca' }, false);

		expect(query('.pr-sidebar-uncertain-location-place-edit')).toBeNull();
	});

	it('should invite someone who cannot edit to add nothing', () => {
		render(null, false);

		expect(promptLabels()).toEqual([]);
	});

	describe('searching for a place', () => {
		const WESTIN_HOUSTON: PlaceSuggestion = {
			placeId: 'westin-houston',
			name: 'The Westin Houston Downtown',
			address: '1520 Texas Ave, Houston, TX 77002, United States',
		};

		const placeSearch = (): DebugElement =>
			fixture.debugElement.query(By.directive(SidebarPlaceSearchComponent));

		const openPlaceSearch = (): void => {
			render(null, true);
			clickPrompt('Add a place or address…');
		};

		it('should open the place search when the place prompt is clicked', () => {
			openPlaceSearch();

			expect(placeSearch()).not.toBeNull();
			expect(promptLabels()).toEqual(['Add coordinates…']);
		});

		it('should pass on the place chosen in the search and close it', () => {
			const chosenPlaces: PlaceSuggestion[] = [];
			fixture.componentInstance.placeSuggestionChosen.subscribe((place) =>
				chosenPlaces.push(place),
			);
			openPlaceSearch();

			placeSearch().triggerEventHandler('placeChosen', WESTIN_HOUSTON);
			fixture.detectChanges();

			expect(chosenPlaces).toEqual([WESTIN_HOUSTON]);
			expect(placeSearch()).toBeNull();
		});

		it('should ask for the place modal when the place is edited manually', () => {
			let placeRequests = 0;
			fixture.componentInstance.placeRequested.subscribe(
				() => (placeRequests += 1),
			);
			openPlaceSearch();

			placeSearch().triggerEventHandler('editManuallyRequested');
			fixture.detectChanges();

			expect(placeRequests).toBe(1);
			expect(placeSearch()).toBeNull();
		});

		it('should go back to the place prompt when the search is cancelled', () => {
			openPlaceSearch();

			placeSearch().triggerEventHandler('cancelled');
			fixture.detectChanges();

			expect(placeSearch()).toBeNull();
			expect(promptLabels()).toContain('Add a place or address…');
		});

		it('should open the place search when an editor edits a saved place', () => {
			render({ name: 'Cabo da Roca', city: 'Colares' }, true);

			click('.pr-sidebar-uncertain-location-place-edit');

			expect(placeSearch()).not.toBeNull();
			expect(placeText()).toBeUndefined();
		});

		it('should open the place search when an editor clicks anywhere on a saved place', () => {
			render({ name: 'Cabo da Roca', city: 'Colares' }, true);

			click('.pr-sidebar-uncertain-location-place-value');

			expect(placeSearch()).not.toBeNull();
		});

		it('should name the saved place on its edit button', () => {
			render({ name: 'Cabo da Roca', city: 'Colares' }, true);

			expect(
				query('.pr-sidebar-uncertain-location-place-editable').getAttribute(
					'aria-label',
				),
			).toBe('Edit place or address: Cabo da Roca, Colares');
		});

		it('should show a saved place as plain text to someone who cannot edit', () => {
			render({ name: 'Cabo da Roca', city: 'Colares' }, false);

			expect(query('.pr-sidebar-uncertain-location-place-editable')).toBeNull();
			expect(placeText()).toBe('Cabo da Roca, Colares');
		});

		it('should open the place search when an editor edits an unknown place', () => {
			render({ locationPrecision: 'unknown' }, true);

			click('.pr-sidebar-uncertain-location-place-edit');

			expect(placeSearch()).not.toBeNull();
		});

		it('should show the saved place again when editing it is cancelled', () => {
			render({ name: 'Cabo da Roca', city: 'Colares' }, true);
			click('.pr-sidebar-uncertain-location-place-edit');

			placeSearch().triggerEventHandler('cancelled');
			fixture.detectChanges();

			expect(placeSearch()).toBeNull();
			expect(placeText()).toBe('Cabo da Roca, Colares');
		});

		it('should close the place search when another item is selected', () => {
			fixture.componentRef.setInput('itemId', 1);
			openPlaceSearch();

			fixture.componentRef.setInput('itemId', 2);
			fixture.detectChanges();

			expect(placeSearch()).toBeNull();
		});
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

	describe('with suggested coordinates', () => {
		const WESTIN_HOUSTON_PLACE = { name: 'The Westin Houston Downtown' };
		let acceptances: number;
		let dismissals: number;

		beforeEach(() => {
			acceptances = 0;
			dismissals = 0;
			fixture.componentInstance.suggestedCoordinatesAccepted.subscribe(
				() => (acceptances += 1),
			);
			fixture.componentInstance.suggestedCoordinatesDismissed.subscribe(
				() => (dismissals += 1),
			);
			fixture.componentRef.setInput('suggestedCoordinates', LISBON);
			render(WESTIN_HOUSTON_PLACE, true);
		});

		it('should show the suggestion in place of the coordinates prompt', () => {
			expect(query('.pr-sidebar-coordinates-suggestion')).not.toBeNull();
			expect(promptLabels()).toEqual([]);
		});

		it('should pass on an accepted suggestion', () => {
			click('.pr-sidebar-coordinates-accept');

			expect(acceptances).toBe(1);
		});

		it('should pass on a rejected suggestion', () => {
			click('.pr-sidebar-coordinates-reject');

			expect(dismissals).toBe(1);
		});

		it('should drop the suggestion when the place search opens', () => {
			click('.pr-sidebar-uncertain-location-place-editable');

			expect(dismissals).toBe(1);
		});
	});
});
