import { expect, test } from '@playwright/test';
import {
	LEGACY_APP_LOGIN_PATH,
	VISION_DASHBOARD_PATH,
} from '../support/e2e-environment';

test.describe('login hand-off', () => {
	test('a logged-in user lands on My Dashboard without logging in again', async ({
		page,
	}) => {
		await page.goto(VISION_DASHBOARD_PATH);

		await expect(page).toHaveURL(new RegExp(`${VISION_DASHBOARD_PATH}$`));
		await expect(
			page.getByRole('heading', { level: 1, name: 'My Dashboard' }),
		).toBeVisible();
	});

	test.describe('without a session', () => {
		test.use({ storageState: { cookies: [], origins: [] } });

		test('a logged-out user is sent to the old app login page', async ({
			page,
		}) => {
			await page.goto(VISION_DASHBOARD_PATH);

			await expect(page).toHaveURL(new RegExp(LEGACY_APP_LOGIN_PATH));
		});
	});
});
