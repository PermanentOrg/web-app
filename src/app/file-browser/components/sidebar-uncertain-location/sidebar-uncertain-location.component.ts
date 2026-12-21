import {
	Component,
	computed,
	input,
	linkedSignal,
	output,
} from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import { faPenToSquare } from '@fortawesome/pro-regular-svg-icons';
import { LocnVOData } from '@models';
import {
	Coordinates,
	coordinatesFromLocation,
} from '@shared/utilities/coordinates';
import { SharedModule } from '@shared/shared.module';
import { formatPlaceOrAddress } from '@shared/utilities/place-or-address';
import { SidebarAddPromptComponent } from '@fileBrowser/components/sidebar-add-prompt/sidebar-add-prompt.component';
import { SidebarCoordinatesComponent } from '@fileBrowser/components/sidebar-coordinates/sidebar-coordinates.component';
import { SidebarPlaceSearchComponent } from '@fileBrowser/components/sidebar-place-search/sidebar-place-search.component';
import { PlaceSuggestion } from '@shared/services/google-places/google-places.service';

@Component({
	selector: 'pr-sidebar-uncertain-location',
	standalone: true,
	imports: [
		FontAwesomeModule,
		SharedModule,
		SidebarAddPromptComponent,
		SidebarCoordinatesComponent,
		SidebarPlaceSearchComponent,
	],
	templateUrl: './sidebar-uncertain-location.component.html',
	styleUrls: ['./sidebar-uncertain-location.component.scss'],
})
export class SidebarUncertainLocationComponent {
	location = input<LocnVOData | null>(null);
	canEdit = input(false);
	itemId = input<unknown>();
	suggestedCoordinates = input<Coordinates | null>(null);

	coordinatesChange = output<Coordinates | null>();
	coordinatesMapRequested = output<void>();
	placeRequested = output<void>();
	placeSuggestionChosen = output<PlaceSuggestion>();
	suggestedCoordinatesAccepted = output<void>();
	suggestedCoordinatesDismissed = output<void>();

	readonly editIcon = faPenToSquare;

	isSearchingForPlace = linkedSignal({
		source: this.itemId,
		computation: () => false,
	});

	isPlaceUnknown = computed(
		() => this.location()?.locationPrecision === 'unknown',
	);
	placeOrAddress = computed(() =>
		this.isPlaceUnknown()
			? 'Unknown place and address'
			: formatPlaceOrAddress(this.location()),
	);
	areCoordinatesSaved = computed(
		() => coordinatesFromLocation(this.location()) !== null,
	);
	isLocationMissing = computed(
		() => !this.placeOrAddress() && !this.areCoordinatesSaved(),
	);

	public startSearchingForPlace(): void {
		this.suggestedCoordinatesDismissed.emit();
		this.isSearchingForPlace.set(true);
	}

	public stopSearchingForPlace(): void {
		this.isSearchingForPlace.set(false);
	}

	public choosePlaceSuggestion(suggestion: PlaceSuggestion): void {
		this.isSearchingForPlace.set(false);
		this.placeSuggestionChosen.emit(suggestion);
	}

	public editPlaceManually(): void {
		this.isSearchingForPlace.set(false);
		this.placeRequested.emit();
	}
}
