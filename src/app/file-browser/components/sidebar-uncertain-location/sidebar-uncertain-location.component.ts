import { Component, computed, input, output } from '@angular/core';
import { LocnVOData } from '@models';
import {
	Coordinates,
	coordinatesFromLocation,
} from '@shared/utilities/coordinates';
import { SharedModule } from '@shared/shared.module';
import type { KeysOfType } from '@shared/utilities/keysoftype';
import { SidebarAddPromptComponent } from '@fileBrowser/components/sidebar-add-prompt/sidebar-add-prompt.component';
import { SidebarCoordinatesComponent } from '@fileBrowser/components/sidebar-coordinates/sidebar-coordinates.component';

const PLACE_AND_ADDRESS_FIELDS: Array<
	KeysOfType<LocnVOData, string | undefined>
> = [
	'name',
	'sublocation',
	'streetNumber',
	'streetName',
	'locality',
	'city',
	'adminTwoName',
	'adminOneName',
	'postalCode',
	'country',
];

@Component({
	selector: 'pr-sidebar-uncertain-location',
	standalone: true,
	imports: [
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

	isPlaceOrAddressSaved = computed(() =>
		PLACE_AND_ADDRESS_FIELDS.some(
			(field) => !!this.location()?.[field]?.trim(),
		),
	);
	areCoordinatesSaved = computed(
		() => coordinatesFromLocation(this.location()) !== null,
	);
	isLocationMissing = computed(
		() => !this.isPlaceOrAddressSaved() && !this.areCoordinatesSaved(),
	);
}
