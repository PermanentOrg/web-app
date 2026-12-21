import {
	Component,
	computed,
	effect,
	ElementRef,
	input,
	linkedSignal,
	output,
	signal,
	viewChild,
} from '@angular/core';
import { FontAwesomeModule } from '@fortawesome/angular-fontawesome';
import {
	faArrowTurnDownLeft,
	faCheck,
	faLocationCrosshairs,
	faPenToSquare,
	faXmark,
} from '@fortawesome/pro-regular-svg-icons';
import { LocnVOData } from '@models';
import { SidebarAddPromptComponent } from '@fileBrowser/components/sidebar-add-prompt/sidebar-add-prompt.component';
import {
	Coordinates,
	coordinatesFromLocation,
	formatCoordinates,
	parseCoordinates,
} from '@shared/utilities/coordinates';

@Component({
	selector: 'pr-sidebar-coordinates',
	standalone: true,
	imports: [FontAwesomeModule, SidebarAddPromptComponent],
	templateUrl: './sidebar-coordinates.component.html',
	styleUrls: ['./sidebar-coordinates.component.scss'],
})
export class SidebarCoordinatesComponent {
	location = input<LocnVOData | null>(null);
	canEdit = input(false);
	itemId = input<unknown>();
	suggestedCoordinates = input<Coordinates | null>(null);

	coordinatesChange = output<Coordinates | null>();
	mapRequested = output<void>();
	suggestionAccepted = output<void>();
	suggestionRejected = output<void>();

	readonly editIcon = faPenToSquare;
	readonly mapIcon = faLocationCrosshairs;
	readonly submitIcon = faArrowTurnDownLeft;
	readonly acceptIcon = faCheck;
	readonly rejectIcon = faXmark;

	isEditing = linkedSignal({
		source: this.itemId,
		computation: () => false,
	});
	draft = signal('');

	private draftInput = viewChild<ElementRef<HTMLInputElement>>('draftInput');

	storedCoordinates = computed(() => coordinatesFromLocation(this.location()));

	formattedCoordinates = computed(() => {
		const coordinates = this.storedCoordinates();
		return coordinates ? formatCoordinates(coordinates) : null;
	});

	formattedSuggestedCoordinates = computed(() => {
		const suggestedCoordinates = this.suggestedCoordinates();
		const canTakeSuggestion =
			this.canEdit() && this.storedCoordinates() === null;
		return suggestedCoordinates && canTakeSuggestion
			? formatCoordinates(suggestedCoordinates)
			: null;
	});

	isDraftEmpty = computed(() => this.draft().trim() === '');

	draftCoordinates = computed(() => parseCoordinates(this.draft()));

	isDraftValid = computed(
		() => this.isDraftEmpty() || this.draftCoordinates() !== null,
	);

	constructor() {
		effect(() => this.focusDraftInputWhenItAppears());
	}

	public startEditing(): void {
		this.draft.set(this.formattedCoordinates() ?? '');
		this.isEditing.set(true);
	}

	public cancel(): void {
		this.isEditing.set(false);
	}

	public onDraftInput(event: Event): void {
		this.draft.set((event.target as HTMLInputElement).value);
	}

	public submit(): void {
		if (!this.isDraftValid()) {
			return;
		}
		if (!this.isDraftUnchanged()) {
			this.coordinatesChange.emit(this.draftCoordinates());
		}
		this.isEditing.set(false);
	}

	public chooseOnMap(): void {
		this.isEditing.set(false);
		this.mapRequested.emit();
	}

	private isDraftUnchanged(): boolean {
		return this.draft().trim() === (this.formattedCoordinates() ?? '');
	}

	private focusDraftInputWhenItAppears(): void {
		this.draftInput()?.nativeElement.focus();
	}
}
