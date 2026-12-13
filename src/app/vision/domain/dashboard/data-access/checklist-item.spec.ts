import { ChecklistItem, markArchiveCreatedAsCompleted } from './checklist-item';

describe('markArchiveCreatedAsCompleted', () => {
	it('should mark the archive created item as completed and leave the rest alone', () => {
		const checklistItems: ChecklistItem[] = [
			{ id: 'archiveCreated', title: 'Create your archive', completed: false },
			{ id: 'firstUpload', title: 'Upload a file', completed: false },
			{ id: 'legacyContact', title: 'Add a contact', completed: true },
		];

		expect(markArchiveCreatedAsCompleted(checklistItems)).toEqual([
			{ id: 'archiveCreated', title: 'Create your archive', completed: true },
			{ id: 'firstUpload', title: 'Upload a file', completed: false },
			{ id: 'legacyContact', title: 'Add a contact', completed: true },
		]);
	});

	it('should not change the items it was given', () => {
		const checklistItems: ChecklistItem[] = [
			{ id: 'archiveCreated', title: 'Create your archive', completed: false },
		];

		markArchiveCreatedAsCompleted(checklistItems);

		expect(checklistItems[0].completed).toBeFalse();
	});
});
