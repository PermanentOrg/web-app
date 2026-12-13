import { Component, computed, input, output } from '@angular/core';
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

@Component({
	selector: 'pr-sidebar-uncertain-location',
	standalone: true,
	imports: [
		FontAwesomeModule,
		SharedModule,
		SidebarAddPromptComponent,
		SidebarCoordinatesComponent,
	],
	templateUrl: './sidebar-uncertain-location.component.html',
	styleUrls: ['./sidebar-uncertain-location.component.scss'],
})
export class SidebarUncertainLocationComponent {
	location = input<LocnVOData | null>(null);
	canEdit = input(false);
	itemId = input<unknown>();

	coordinatesChange = output<Coordinates | null>();
	coordinatesMapRequested = output<void>();
	placeRequested = output<void>();

	readonly editIcon = faPenToSquare;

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
}
