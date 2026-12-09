import { expect, type Page } from '@playwright/test';

const DOCUMENT_MARKER_PROPERTY = 'visionE2eDocumentMarker';

export async function markCurrentDocument(page: Page): Promise<void> {
	await page.evaluate((markerProperty) => {
		Reflect.set(window, markerProperty, true);
	}, DOCUMENT_MARKER_PROPERTY);
}

// A full page load wipes the marker, so finding it proves the router navigated in place.
export async function expectStillOnMarkedDocument(page: Page): Promise<void> {
	expect(
		await page.evaluate(
			(markerProperty) => Reflect.get(window, markerProperty) === true,
			DOCUMENT_MARKER_PROPERTY,
		),
	).toBe(true);
}
