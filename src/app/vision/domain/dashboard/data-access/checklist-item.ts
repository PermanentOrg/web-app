export type ChecklistItemId =
	| 'archiveCreated'
	| 'storageRedeemed'
	| 'legacyContact'
	| 'archiveSteward'
	| 'archiveProfile'
	| 'firstUpload'
	| 'publishContent';

export interface ChecklistItem {
	id: ChecklistItemId;
	title: string;
	completed: boolean;
}

export interface ChecklistResponseBody {
	checklistItems: ChecklistItem[];
}

// Stela doesn't report the archive created at sign-up, so we mark it done, as the old checklist does.
const ALWAYS_COMPLETED_CHECKLIST_ITEM_ID: ChecklistItemId = 'archiveCreated';

export function markArchiveCreatedAsCompleted(
	checklistItems: ChecklistItem[],
): ChecklistItem[] {
	return checklistItems.map((checklistItem) =>
		checklistItem.id === ALWAYS_COMPLETED_CHECKLIST_ITEM_ID
			? { ...checklistItem, completed: true }
			: checklistItem,
	);
}
