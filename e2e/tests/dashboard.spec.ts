import { expect, test } from '@playwright/test';
import {
	LEGACY_APP_PRIVATE_FILES_PATH,
	VISION_DASHBOARD_PATH,
} from '../support/e2e-environment';
import {
	expectStillOnMarkedDocument,
	markCurrentDocument,
} from '../support/same-document';
import {
	buildExpectedSwitchToArchiveHref,
	openDashboardAndCaptureStelaData,
} from '../support/stela-responses';

const ALWAYS_COMPLETED_CHECKLIST_ITEM_ID = 'archiveCreated';

test.describe('dashboard', () => {
	test('the archives card lists every owned archive stela returns, each linking to it in the old app', async ({
		page,
	}) => {
		const { ownedArchives } = await openDashboardAndCaptureStelaData(
			page,
			VISION_DASHBOARD_PATH,
		);

		const archiveLinks = page.locator('a.archive-list__item');
		await expect(archiveLinks).toHaveCount(ownedArchives.length);
		const expectedCountLabel =
			ownedArchives.length === 1
				? '1 archive'
				: `${ownedArchives.length} archives`;
		await expect(
			page.getByText(expectedCountLabel, { exact: true }),
		).toBeVisible();

		for (const [archiveIndex, ownedArchive] of ownedArchives.entries()) {
			const archiveLink = archiveLinks.nth(archiveIndex);
			await expect(archiveLink).toContainText(
				`The ${ownedArchive.name} Archive`,
			);
			await expect(archiveLink).toHaveAttribute(
				'href',
				buildExpectedSwitchToArchiveHref(
					LEGACY_APP_PRIVATE_FILES_PATH,
					ownedArchive.archiveNbr,
				),
			);
		}
	});

	test('the checklist card shows every item stela returns, completed ones marked done', async ({
		page,
	}) => {
		const { checklistItems } = await openDashboardAndCaptureStelaData(
			page,
			VISION_DASHBOARD_PATH,
		);

		const checklistRows = page.locator('.checklist__item');
		await expect(checklistRows).toHaveCount(checklistItems.length);
		for (const checklistItem of checklistItems) {
			const checklistRow = checklistRows.filter({
				hasText: checklistItem.title,
			});
			const shouldShowAsDone =
				checklistItem.completed ||
				checklistItem.id === ALWAYS_COMPLETED_CHECKLIST_ITEM_ID;
			if (shouldShowAsDone) {
				await expect(checklistRow).toHaveClass(/checklist__item--completed/);
			} else {
				await expect(checklistRow).not.toHaveClass(
					/checklist__item--completed/,
				);
			}
		}
	});

	test('on a wide screen the side menu stays open and the widgets sit side by side', async ({
		page,
	}) => {
		await page.goto(VISION_DASHBOARD_PATH);
		const archivesCard = page.locator('pr-vision-archive-list-widget');
		const checklistCard = page.locator('pr-vision-checklist-widget');
		await expect(archivesCard).toBeVisible();

		await expect(page.getByLabel('Main navigation')).toBeVisible();
		await expect(
			page.getByRole('button', { name: 'Open navigation menu' }),
		).toHaveCount(0);
		const archivesCardBox = await archivesCard.boundingBox();
		const checklistCardBox = await checklistCard.boundingBox();

		expect(checklistCardBox?.y).toBe(archivesCardBox?.y);
		expect(checklistCardBox?.x ?? 0).toBeGreaterThan(
			(archivesCardBox?.x ?? 0) + (archivesCardBox?.width ?? 0) - 1,
		);
	});

	test('the tab title names the dashboard', async ({ page }) => {
		await page.goto(VISION_DASHBOARD_PATH);

		await expect(page).toHaveTitle('My Dashboard | Permanent.org');
	});

	test('I want to go back opens the old app private files without reloading the page', async ({
		page,
	}) => {
		await page.goto(VISION_DASHBOARD_PATH);
		await expect(
			page.getByRole('heading', { level: 1, name: 'My Dashboard' }),
		).toBeVisible();
		await markCurrentDocument(page);

		await page.getByRole('link', { name: 'I want to go back' }).click();

		await expect(page).toHaveURL(
			new RegExp(`${LEGACY_APP_PRIVATE_FILES_PATH}$`),
		);
		await expectStillOnMarkedDocument(page);
	});
});
