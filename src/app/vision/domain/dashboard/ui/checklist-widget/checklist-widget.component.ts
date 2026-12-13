import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output,
} from '@angular/core';
import { FaIconComponent } from '@fortawesome/angular-fontawesome';
import {
	IconDefinition,
	faAddressCard,
	faBoxArchive,
	faCircleCheck,
	faCloudArrowUp,
	faGift,
	faGlobe,
	faIdBadge,
	faListCheck,
	faSquare,
	faUserShield,
} from '@fortawesome/pro-regular-svg-icons';
import { WidgetLoadState } from '../../../../core/data-access/widget-load-state';
import { WidgetCardComponent } from '../../../../ui/widget-card/widget-card.component';
import {
	ChecklistItem,
	ChecklistItemId,
} from '../../data-access/checklist-item';

const CHECKLIST_ITEM_ICON_BY_ID: Record<ChecklistItemId, IconDefinition> = {
	archiveCreated: faBoxArchive,
	storageRedeemed: faGift,
	firstUpload: faCloudArrowUp,
	archiveSteward: faUserShield,
	legacyContact: faAddressCard,
	archiveProfile: faIdBadge,
	publishContent: faGlobe,
};

export interface ChecklistHeadline {
	heading: string;
	subheading: string;
}

export function describeChecklistProgress(
	completedItemCount: number,
	totalItemCount: number,
): ChecklistHeadline {
	if (totalItemCount > 0 && completedItemCount === totalItemCount) {
		return {
			heading: 'All done! 🎉',
			subheading: 'Your archive is all set up',
		};
	}
	if (completedItemCount * 2 >= totalItemCount && completedItemCount > 0) {
		return {
			heading: 'Halfway there! 🔥',
			subheading: 'Keep going to unlock everything',
		};
	}
	return {
		heading: "Let's get started",
		subheading: 'A few steps to set up your archive',
	};
}

@Component({
	selector: 'pr-vision-checklist-widget',
	imports: [FaIconComponent, WidgetCardComponent],
	templateUrl: './checklist-widget.component.html',
	styleUrl: './checklist-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChecklistWidgetComponent {
	public readonly checklistLoadState =
		input.required<WidgetLoadState<ChecklistItem[]>>();
	public readonly retryRequested = output();

	protected readonly checklistIcon = faListCheck;
	protected readonly completedIcon = faCircleCheck;

	private readonly checklistItems = computed(() => {
		const checklistLoadState = this.checklistLoadState();
		return checklistLoadState.status === 'ready'
			? checklistLoadState.value
			: [];
	});

	protected readonly checklistItemsCompletedFirst = computed(() =>
		[...this.checklistItems()]
			.sort(
				(firstItem, secondItem) =>
					Number(secondItem.completed) - Number(firstItem.completed),
			)
			.map((checklistItem) => ({
				...checklistItem,
				icon: CHECKLIST_ITEM_ICON_BY_ID[checklistItem.id] ?? faSquare,
			})),
	);

	protected readonly checklistHeadline = computed((): ChecklistHeadline => {
		if (this.checklistLoadState().status !== 'ready') {
			return { heading: 'Your checklist', subheading: '' };
		}
		const checklistItems = this.checklistItems();
		const completedItemCount = checklistItems.filter(
			(checklistItem) => checklistItem.completed,
		).length;
		return describeChecklistProgress(completedItemCount, checklistItems.length);
	});
}
