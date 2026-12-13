import { componentWrapperDecorator } from '@storybook/angular';

export const visionThemeDecorator = componentWrapperDecorator(
	(story) =>
		`<div class="pr-vision-theme" style="max-width: 564px; padding: 24px; background: var(--pv-color-page-background);">${story}</div>`,
);
