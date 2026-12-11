import { expect, test } from '@playwright/test';
import {
	LEGACY_APP_PRIVATE_FILES_PATH,
	VISION_DASHBOARD_PATH,
} from '../support/e2e-environment';

test.describe('phone layout', () => {
	test('the menu folds into a drawer that closes after picking Home', async ({
		page,
	}) => {
		await page.goto(VISION_DASHBOARD_PATH);
		const mainNavigation = page.getByLabel('Main navigation');
		await expect(mainNavigation).toBeHidden();

		await page.getByRole('button', { name: 'Open navigation menu' }).click();
		await expect(mainNavigation).toBeVisible();
		await mainNavigation.getByRole('link', { name: 'Home' }).click();

		await expect(mainNavigation).toBeHidden();
		await expect(
			page.getByRole('heading', { level: 1, name: 'My Dashboard' }),
		).toBeVisible();
	});

	test('the title and I want to go back share one line', async ({ page }) => {
		await page.goto(VISION_DASHBOARD_PATH);

		const pageTitleBox = await page
			.getByRole('heading', { level: 1, name: 'My Dashboard' })
			.boundingBox();
		const wayBackButtonBox = await page
			.getByRole('link', { name: 'I want to go back' })
			.boundingBox();
		const pageTitleCenterY =
			(pageTitleBox?.y ?? 0) + (pageTitleBox?.height ?? 0) / 2;
		const wayBackButtonCenterY =
			(wayBackButtonBox?.y ?? 0) + (wayBackButtonBox?.height ?? 0) / 2;

		expect(Math.abs(pageTitleCenterY - wayBackButtonCenterY)).toBeLessThan(
			wayBackButtonBox?.height ?? 0,
		);
	});

	test('the widgets stack in one column that fits the screen', async ({
		page,
	}) => {
		await page.goto(VISION_DASHBOARD_PATH);
		const archivesCard = page.locator('pr-vision-archive-list-widget');
		const checklistCard = page.locator('pr-vision-checklist-widget');
		await expect(archivesCard).toBeVisible();

		const archivesCardBox = await archivesCard.boundingBox();
		const checklistCardBox = await checklistCard.boundingBox();
		const viewportWidth = page.viewportSize()?.width ?? 0;

		expect(checklistCardBox?.y ?? 0).toBeGreaterThan(
			(archivesCardBox?.y ?? 0) + (archivesCardBox?.height ?? 0) - 1,
		);
		expect(
			(archivesCardBox?.x ?? 0) + (archivesCardBox?.width ?? 0),
		).toBeLessThanOrEqual(viewportWidth);
	});

	test('the old app keeps the try out the new app button off small screens', async ({
		page,
	}) => {
		await page.goto(LEGACY_APP_PRIVATE_FILES_PATH);

		await expect(
			page.getByRole('link', { name: 'Try out the new app' }),
		).toBeHidden();
	});
});
