import { provideRouter, withDisabledInitialNavigation } from '@angular/router';

// Storybook's iframe URL matches no route, so skip the navigation that would report it.
export function provideStoryRouter() {
	return provideRouter([], withDisabledInitialNavigation());
}
