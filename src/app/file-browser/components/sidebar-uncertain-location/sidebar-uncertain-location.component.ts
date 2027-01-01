import { Component, input, output } from '@angular/core';
import { LocnVOData } from '@models';
import { Coordinates } from '@shared/utilities/coordinates';
import { SidebarCoordinatesComponent } from '@fileBrowser/components/sidebar-coordinates/sidebar-coordinates.component';

@Component({
	selector: 'pr-sidebar-uncertain-location',
	standalone: true,
	imports: [SidebarCoordinatesComponent],
	templateUrl: './sidebar-uncertain-location.component.html',
	styleUrls: ['./sidebar-uncertain-location.component.scss'],
})
export class SidebarUncertainLocationComponent {
	location = input<LocnVOData | null>(null);
	canEdit = input(false);
	itemId = input<unknown>();

	coordinatesChange = output<Coordinates | null>();
	coordinatesMapRequested = output<void>();
}
