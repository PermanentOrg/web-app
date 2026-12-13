import { DefaultUrlSerializer } from '@angular/router';
import {
	Meta,
	StoryObj,
	applicationConfig,
	componentWrapperDecorator,
} from '@storybook/angular';
import { provideStoryRouter } from '../../../testing/provide-story-router';
import { NavigationAccountMenuComponent } from './navigation-account-menu.component';

const meta: Meta<NavigationAccountMenuComponent> = {
	title: 'Vision/Layout/Navigation account menu',
	component: NavigationAccountMenuComponent,
	decorators: [
		applicationConfig({ providers: [provideStoryRouter()] }),
		componentWrapperDecorator(
			(story) =>
				`<div class="pr-vision-theme" style="width: 280px; padding: 160px 24px 24px; background: var(--pv-gradient-navigation);">${story}</div>`,
		),
	],
	args: {
		accountSettingsLink: new DefaultUrlSerializer().parse(
			'/app/(private//dialog:account)',
		),
	},
};

export default meta;
type Story = StoryObj<NavigationAccountMenuComponent>;

export const WithName: Story = {
	args: {
		currentAccountLoadState: {
			status: 'ready',
			value: {
				fullName: 'Ada Lovelace',
				primaryEmail: { address: 'ada@example.org' },
			},
		},
	},
};

export const WithoutName: Story = {
	args: {
		currentAccountLoadState: {
			status: 'ready',
			value: { fullName: null, primaryEmail: { address: 'ada@example.org' } },
		},
	},
};

export const Loading: Story = {
	args: { currentAccountLoadState: { status: 'loading' } },
};
