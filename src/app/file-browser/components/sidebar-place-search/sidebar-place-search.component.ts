import {
	afterNextRender,
	Component,
	computed,
	ElementRef,
	inject,
	linkedSignal,
	output,
	signal,
	viewChild,
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import {
	faArrowTurnDownLeft,
	faMagnifyingGlass,
	faPenToSquare,
} from '@fortawesome/pro-regular-svg-icons';
import {
	catchError,
	debounceTime,
	from,
	map,
	Observable,
	of,
	Subject,
	switchMap,
} from 'rxjs';
import {
	GooglePlacesService,
	PlaceSuggestion,
} from '@shared/services/google-places/google-places.service';

export const PLACE_SEARCH_DEBOUNCE_MILLISECONDS = 300;

interface PlaceSearchResult {
	searchText: string;
	suggestions: PlaceSuggestion[];
	hasFailed: boolean;
}

const NOTHING_SEARCHED: PlaceSearchResult = {
	searchText: '',
	suggestions: [],
	hasFailed: false,
};

let instanceCount = 0;

@Component({
	selector: 'pr-sidebar-place-search',
	standalone: true,
	imports: [FontAwesomeModule],
	templateUrl: './sidebar-place-search.component.html',
	styleUrls: ['./sidebar-place-search.component.scss'],
})
export class SidebarPlaceSearchComponent {
	placeChosen = output<PlaceSuggestion>();
	editManuallyRequested = output<void>();
	cancelled = output<void>();

	readonly searchIcon = faMagnifyingGlass;
	readonly editIcon = faPenToSquare;
	readonly submitIcon = faArrowTurnDownLeft;
	readonly elementIdPrefix = `pr-sidebar-place-search-${(instanceCount += 1)}`;
	readonly listboxElementId = `${this.elementIdPrefix}-listbox`;

	private readonly googlePlaces = inject(GooglePlacesService);
	private readonly searchInput =
		viewChild.required<ElementRef<HTMLInputElement>>('searchInput');

	searchText = signal('');

	private readonly searchTextChanges = new Subject<string>();

	private latestSearchResult = toSignal(
		this.searchTextChanges.pipe(
			debounceTime(PLACE_SEARCH_DEBOUNCE_MILLISECONDS),
			switchMap((searchText) => this.searchFor(searchText)),
		),
		{ initialValue: NOTHING_SEARCHED },
	);

	suggestions = computed(() => this.latestSearchResult().suggestions);

	highlightedIndex = linkedSignal({
		source: this.suggestions,
		computation: () => 0,
	});

	highlightedSuggestion = computed(
		() => this.suggestions()[this.highlightedIndex()] ?? null,
	);

	highlightedOptionElementId = computed(() =>
		this.highlightedSuggestion()
			? this.buildOptionElementId(this.highlightedIndex())
			: null,
	);

	private isLatestSearchForCurrentText = computed(() => {
		const { searchText } = this.latestSearchResult();
		return searchText !== '' && searchText === this.searchText().trim();
	});

	hasSearchFailed = computed(
		() =>
			this.isLatestSearchForCurrentText() &&
			this.latestSearchResult().hasFailed,
	);

	arePlacesNotFound = computed(() => {
		const { suggestions, hasFailed } = this.latestSearchResult();
		return (
			this.isLatestSearchForCurrentText() &&
			!hasFailed &&
			suggestions.length === 0
		);
	});

	constructor() {
		afterNextRender(() => this.searchInput().nativeElement.focus());
	}

	public buildOptionElementId(optionIndex: number): string {
		return `${this.elementIdPrefix}-option-${optionIndex}`;
	}

	public onSearchInput(event: Event): void {
		const searchText = (event.target as HTMLInputElement).value;
		this.searchText.set(searchText);
		this.searchTextChanges.next(searchText);
	}

	public highlightNext(event: Event): void {
		event.preventDefault();
		this.moveHighlightBy(1);
	}

	public highlightPrevious(event: Event): void {
		event.preventDefault();
		this.moveHighlightBy(-1);
	}

	public choose(suggestion: PlaceSuggestion): void {
		this.placeChosen.emit(suggestion);
	}

	public chooseHighlightedSuggestion(): void {
		const suggestion = this.highlightedSuggestion();
		if (suggestion) {
			this.choose(suggestion);
		}
	}

	private moveHighlightBy(step: number): void {
		const suggestionCount = this.suggestions().length;
		if (suggestionCount === 0) {
			return;
		}
		this.highlightedIndex.update(
			(index) => (index + step + suggestionCount) % suggestionCount,
		);
	}

	private searchFor(searchText: string): Observable<PlaceSearchResult> {
		const trimmedSearchText = searchText.trim();
		return from(this.googlePlaces.searchPlaces(trimmedSearchText)).pipe(
			map((suggestions) => ({
				searchText: trimmedSearchText,
				suggestions,
				hasFailed: false,
			})),
			catchError(() =>
				of({ searchText: trimmedSearchText, suggestions: [], hasFailed: true }),
			),
		);
	}
}
