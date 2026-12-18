import { fakeAsync, tick } from '@angular/core/testing';
import {
	MockBuilder,
	MockedComponentFixture,
	MockRender,
	ngMocks,
} from 'ng-mocks';
import {
	GooglePlacesService,
	PlaceSuggestion,
} from '@shared/services/google-places/google-places.service';
import {
	PLACE_SEARCH_DEBOUNCE_MILLISECONDS,
	SidebarPlaceSearchComponent,
} from './sidebar-place-search.component';

const WESTIN_HOUSTON: PlaceSuggestion = {
	placeId: 'westin-houston',
	name: 'The Westin Houston Downtown',
	address: '1520 Texas Ave, Houston, TX 77002, United States',
};
const WESTIN_TORONTO: PlaceSuggestion = {
	placeId: 'westin-toronto',
	name: 'The Westin Harbour Castle',
	address: '1 Harbour Square, Toronto, ON M5J 1A6, Canada',
};
const WESTIN_AIRPORT: PlaceSuggestion = {
	placeId: 'westin-airport',
	name: 'The Westin Toronto Airport',
	address: '950 Dixon Rd, Etobicoke, ON M9W 5N4, Canada',
};

describe('SidebarPlaceSearchComponent', () => {
	let fixture: MockedComponentFixture<SidebarPlaceSearchComponent>;
	let searchPlaces: jasmine.Spy;
	let chosenPlaces: PlaceSuggestion[];
	let editManuallyRequests: number;
	let cancellations: number;

	const searchInput = (): HTMLInputElement =>
		ngMocks.find('.pr-sidebar-place-search-input').nativeElement;

	const suggestionElements = (): HTMLElement[] =>
		ngMocks
			.findAll('.pr-sidebar-place-search-suggestion')
			.map((suggestion) => suggestion.nativeElement);

	const suggestionNames = (): string[] =>
		ngMocks
			.findAll('.pr-sidebar-place-search-suggestion-name')
			.map((name) => name.nativeElement.textContent.trim());

	const highlightedSuggestionName = (): string =>
		ngMocks
			.find('.pr-sidebar-place-search-suggestion.highlighted')
			.nativeElement.querySelector('.pr-sidebar-place-search-suggestion-name')
			.textContent.trim();

	const submitButton = (): HTMLButtonElement =>
		ngMocks.find('.pr-sidebar-place-search-submit').nativeElement;

	const notFoundMessage = (): HTMLElement | undefined =>
		ngMocks.find('.pr-sidebar-place-search-not-found', null)?.nativeElement;

	const failedMessage = (): HTMLElement | undefined =>
		ngMocks.find('.pr-sidebar-place-search-failed', null)?.nativeElement;

	const typeAndWait = (searchText: string): void => {
		searchInput().value = searchText;
		searchInput().dispatchEvent(new Event('input'));
		fixture.detectChanges();
		tick(PLACE_SEARCH_DEBOUNCE_MILLISECONDS);
		fixture.detectChanges();
	};

	const pressKey = (key: string): void => {
		searchInput().dispatchEvent(
			new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
		);
		fixture.detectChanges();
	};

	const click = (selector: string): void => {
		ngMocks.find(selector).nativeElement.click();
		fixture.detectChanges();
	};

	beforeEach(async () => {
		searchPlaces = jasmine.createSpy('searchPlaces').and.resolveTo([]);
		await MockBuilder(SidebarPlaceSearchComponent).mock(GooglePlacesService, {
			searchPlaces,
		});
		fixture = MockRender(SidebarPlaceSearchComponent);
		chosenPlaces = [];
		editManuallyRequests = 0;
		cancellations = 0;
		const component = fixture.point.componentInstance;
		component.placeChosen.subscribe((place) => chosenPlaces.push(place));
		component.editManuallyRequested.subscribe(
			() => (editManuallyRequests += 1),
		);
		component.cancelled.subscribe(() => (cancellations += 1));
	});

	it('should put the cursor in the search field when it opens', () => {
		expect(document.activeElement).toBe(searchInput());
	});

	it('should wait for typing to pause before searching', fakeAsync(() => {
		searchInput().value = 'The Westin';
		searchInput().dispatchEvent(new Event('input'));
		fixture.detectChanges();
		tick(PLACE_SEARCH_DEBOUNCE_MILLISECONDS - 1);

		expect(searchPlaces).not.toHaveBeenCalled();

		tick(1);

		expect(searchPlaces).toHaveBeenCalledOnceWith('The Westin');
	}));

	it('should list each suggestion with its name and address', fakeAsync(() => {
		searchPlaces.and.resolveTo([WESTIN_HOUSTON]);

		typeAndWait('The Westin');

		expect(suggestionNames()).toEqual(['The Westin Houston Downtown']);
		expect(
			ngMocks.formatText(
				ngMocks.find('.pr-sidebar-place-search-suggestion-address'),
			),
		).toBe('1520 Texas Ave, Houston, TX 77002, United States');
	}));

	it('should show only the answer to the latest search', fakeAsync(() => {
		let answerFirstSearch: (suggestions: PlaceSuggestion[]) => void;
		searchPlaces.and.returnValues(
			new Promise((resolve) => {
				answerFirstSearch = resolve;
			}),
			Promise.resolve([WESTIN_TORONTO]),
		);

		typeAndWait('The Westin');
		typeAndWait('The Westin Toronto');
		answerFirstSearch([WESTIN_HOUSTON]);
		tick();
		fixture.detectChanges();

		expect(suggestionNames()).toEqual(['The Westin Harbour Castle']);
	}));

	it('should choose a suggestion when it is clicked', fakeAsync(() => {
		searchPlaces.and.resolveTo([WESTIN_HOUSTON, WESTIN_TORONTO]);
		typeAndWait('The Westin');

		suggestionElements()[1].click();

		expect(chosenPlaces).toEqual([WESTIN_TORONTO]);
	}));

	it('should choose the first suggestion with the enter button', fakeAsync(() => {
		searchPlaces.and.resolveTo([WESTIN_HOUSTON, WESTIN_TORONTO]);
		typeAndWait('The Westin');

		click('.pr-sidebar-place-search-submit');

		expect(chosenPlaces).toEqual([WESTIN_HOUSTON]);
	}));

	it('should move the highlight with the arrow keys and wrap around', fakeAsync(() => {
		searchPlaces.and.resolveTo([
			WESTIN_HOUSTON,
			WESTIN_TORONTO,
			WESTIN_AIRPORT,
		]);
		typeAndWait('The Westin');

		pressKey('ArrowDown');
		pressKey('ArrowDown');

		expect(highlightedSuggestionName()).toBe('The Westin Toronto Airport');

		pressKey('ArrowDown');

		expect(highlightedSuggestionName()).toBe('The Westin Houston Downtown');

		pressKey('ArrowUp');

		expect(highlightedSuggestionName()).toBe('The Westin Toronto Airport');
	}));

	it('should point assistive technology at the highlighted suggestion', fakeAsync(() => {
		searchPlaces.and.resolveTo([WESTIN_HOUSTON, WESTIN_TORONTO]);
		typeAndWait('The Westin');

		pressKey('ArrowDown');

		expect(searchInput().getAttribute('aria-activedescendant')).toBe(
			suggestionElements()[1].id,
		);
	}));

	it('should choose the highlighted suggestion when Enter is pressed', fakeAsync(() => {
		searchPlaces.and.resolveTo([WESTIN_HOUSTON, WESTIN_TORONTO]);
		typeAndWait('The Westin');
		pressKey('ArrowDown');

		ngMocks.trigger(ngMocks.find('form'), 'submit');

		expect(chosenPlaces).toEqual([WESTIN_TORONTO]);
	}));

	it('should not offer to save before there is a suggestion', () => {
		expect(submitButton().disabled).toBeTrue();
	});

	it('should say no places were found when a search finds none', fakeAsync(() => {
		typeAndWait('qqqqqqqqqq');

		expect(ngMocks.formatText(notFoundMessage())).toContain('No places found');
	}));

	it('should not say no places were found before anything is typed', () => {
		expect(notFoundMessage()).toBeUndefined();
	});

	it('should say the search failed instead of saying no places were found', fakeAsync(() => {
		searchPlaces.and.rejectWith(new Error('Refused'));

		typeAndWait('The Westin');

		expect(ngMocks.formatText(failedMessage())).toContain(
			"Couldn't search for places",
		);

		expect(notFoundMessage()).toBeUndefined();
	}));

	it('should stop saying the search failed once a search succeeds', fakeAsync(() => {
		searchPlaces.and.rejectWith(new Error('Refused'));
		typeAndWait('The Westin');

		searchPlaces.and.resolveTo([]);
		typeAndWait('The Westin Houston');

		expect(failedMessage()).toBeUndefined();
		expect(notFoundMessage()).toBeDefined();
	}));

	it('should not say the search failed when it finds no places', fakeAsync(() => {
		typeAndWait('qqqqqqqqqq');

		expect(failedMessage()).toBeUndefined();
	}));

	it('should keep searching after a failed search', fakeAsync(() => {
		searchPlaces.and.rejectWith(new Error('Refused'));
		typeAndWait('The Westin');

		searchPlaces.and.resolveTo([WESTIN_HOUSTON]);
		typeAndWait('The Westin Houston');

		expect(suggestionNames()).toEqual(['The Westin Houston Downtown']);
	}));

	it('should ask to edit the place manually', () => {
		click('.pr-sidebar-place-search-edit-manually');

		expect(editManuallyRequests).toBe(1);
	});

	it('should close when Cancel is clicked', () => {
		click('.pr-sidebar-place-search-cancel');

		expect(cancellations).toBe(1);
		expect(chosenPlaces).toEqual([]);
	});

	it('should close when Escape is pressed', () => {
		pressKey('Escape');

		expect(cancellations).toBe(1);
		expect(chosenPlaces).toEqual([]);
	});
});
