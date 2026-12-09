import { DefaultUrlSerializer } from '@angular/router';
import { Meta, StoryObj, applicationConfig } from '@storybook/angular';
import { provideStoryRouter } from '../../../../testing/provide-story-router';
import { visionThemeDecorator } from '../../../../testing/vision-theme-decorator';
import { OwnedArchiveListItem } from '../../data-access/owned-archive';
import { ArchiveListWidgetComponent } from './archive-list-widget.component';

const urlSerializer = new DefaultUrlSerializer();

const SAMPLE_OWNED_ARCHIVES: OwnedArchiveListItem[] = [
	{
		archiveId: '1',
		name: 'Family History',
		createdAt: '2024-03-14T12:00:00Z',
		profileImageUrl: null,
		openArchiveLink: urlSerializer.parse(
			'/app/private?targetArchiveNbr=0001-0001',
		),
	},
	{
		archiveId: '2',
		name: 'Community Garden',
		createdAt: '2025-09-02T12:00:00Z',
		profileImageUrl: null,
		openArchiveLink: urlSerializer.parse(
			'/app/private?targetArchiveNbr=0001-0002',
		),
	},
];

const meta: Meta<ArchiveListWidgetComponent> = {
	title: 'Vision/Dashboard/Archive list widget',
	component: ArchiveListWidgetComponent,
	decorators: [
		applicationConfig({ providers: [provideStoryRouter()] }),
		visionThemeDecorator,
	],
};

export default meta;
type Story = StoryObj<ArchiveListWidgetComponent>;

export const WithArchives: Story = {
	args: {
		ownedArchivesLoadState: { status: 'ready', value: SAMPLE_OWNED_ARCHIVES },
	},
};

export const NoArchives: Story = {
	args: { ownedArchivesLoadState: { status: 'ready', value: [] } },
};

export const Loading: Story = {
	args: { ownedArchivesLoadState: { status: 'loading' } },
};

export const LoadFailed: Story = {
	args: { ownedArchivesLoadState: { status: 'error' } },
};
