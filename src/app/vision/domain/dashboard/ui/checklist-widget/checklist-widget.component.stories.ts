import { Meta, StoryObj } from '@storybook/angular';
import { visionThemeDecorator } from '../../../../testing/vision-theme-decorator';
import { ChecklistItem } from '../../data-access/checklist-item';
import { ChecklistWidgetComponent } from './checklist-widget.component';

const SAMPLE_CHECKLIST_ITEMS: ChecklistItem[] = [
	{ id: 'archiveCreated', title: 'Create your first archive', completed: true },
	{ id: 'storageRedeemed', title: 'Redeem free storage', completed: true },
	{ id: 'firstUpload', title: 'Upload your first file', completed: false },
	{
		id: 'archiveSteward',
		title: 'Assign an archive steward',
		completed: false,
	},
	{ id: 'legacyContact', title: 'Assign a legacy contact', completed: true },
	{ id: 'archiveProfile', title: 'Update archive profile', completed: false },
	{ id: 'publishContent', title: 'Publish your archive', completed: false },
];

const meta: Meta<ChecklistWidgetComponent> = {
	title: 'Vision/Dashboard/Checklist widget',
	component: ChecklistWidgetComponent,
	decorators: [visionThemeDecorator],
};

export default meta;
type Story = StoryObj<ChecklistWidgetComponent>;

export const InProgress: Story = {
	args: {
		checklistLoadState: { status: 'ready', value: SAMPLE_CHECKLIST_ITEMS },
	},
};

export const AllDone: Story = {
	args: {
		checklistLoadState: {
			status: 'ready',
			value: SAMPLE_CHECKLIST_ITEMS.map((checklistItem) => ({
				...checklistItem,
				completed: true,
			})),
		},
	},
};

export const Loading: Story = {
	args: { checklistLoadState: { status: 'loading' } },
};

export const LoadFailed: Story = {
	args: { checklistLoadState: { status: 'error' } },
};
