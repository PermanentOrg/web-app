import { expect, test } from '@playwright/test';
import {
	LEGACY_APP_PRIVATE_FILES_PATH,
	VISION_DASHBOARD_PATH,
} from '../support/e2e-environment';
import {
	expectStillOnMarkedDocument,
	markCurrentDocument,
} from '../support/same-document';

test.describe('try out the new app', () => {
	test('the old private files offer the new dashboard and open it without reloading the page', async ({
		page,
	}) => {
		await page.goto(LEGACY_APP_PRIVATE_FILES_PATH);
		const tryNewAppLink = page.getByRole('link', {
			name: 'Try out the new app',
		});
		await expect(tryNewAppLink).toBeVisible();
		await markCurrentDocument(page);

		await tryNewAppLink.click();

		await expect(page).toHaveURL(new RegExp(`${VISION_DASHBOARD_PATH}$`));
		await expect(
			page.getByRole('heading', { level: 1, name: 'My Dashboard' }),
		).toBeVisible();
		await expectStillOnMarkedDocument(page);
	});

	test('the new dashboard leaves the old navigation bar behind', async ({
		page,
	}) => {
		await page.goto(VISION_DASHBOARD_PATH);
		await expect(
			page.getByRole('heading', { level: 1, name: 'My Dashboard' }),
		).toBeVisible();

		await expect(
			page.getByRole('link', { name: 'Try out the new app' }),
		).toHaveCount(0);
	});
});
