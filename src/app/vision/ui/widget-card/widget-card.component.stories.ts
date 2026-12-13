import { Meta, StoryObj, argsToTemplate } from '@storybook/angular';
import { faListCheck } from '@fortawesome/pro-regular-svg-icons';
import { visionThemeDecorator } from '../../testing/vision-theme-decorator';
import { WidgetCardComponent } from './widget-card.component';

const meta: Meta<WidgetCardComponent> = {
	title: 'Vision/Widget card',
	component: WidgetCardComponent,
	decorators: [visionThemeDecorator],
	args: {
		icon: faListCheck,
		heading: 'Widget heading',
		subheading: 'A short line about this widget',
		errorMessage: "We couldn't load this widget.",
	},
	render: (storyArgs) => ({
		props: storyArgs,
		template: `<pr-vision-widget-card ${argsToTemplate(storyArgs)}><p>Widget content goes here.</p></pr-vision-widget-card>`,
	}),
};

export default meta;
type Story = StoryObj<WidgetCardComponent>;

export const Ready: Story = { args: { loadStatus: 'ready' } };

export const Loading: Story = { args: { loadStatus: 'loading' } };

export const LoadFailed: Story = { args: { loadStatus: 'error' } };
