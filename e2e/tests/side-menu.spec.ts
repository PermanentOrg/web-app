import { expect, test } from '@playwright/test';
import { VISION_DASHBOARD_PATH } from '../support/e2e-environment';
import {
	expectStillOnMarkedDocument,
	markCurrentDocument,
} from '../support/same-document';
import { openPageAndCaptureCurrentAccount } from '../support/stela-responses';

const EXPECTED_MAIN_NAVIGATION_LINKS = [
	{ label: 'Home', href: VISION_DASHBOARD_PATH },
	{ label: 'Public Gallery', href: '/gallery' },
	{
		label: 'Legacy Planning',
		// The app's DoubleSlashUrlSerializer writes the outlet separator `//` as `/__/`.
		href: '/app/(private/__/dialog:settings)#legacy-planning',
	},
	{ label: 'App Files', href: '/app/apps' },
	{ label: 'Help', href: 'https://desk.zoho.com/portal/permanent/home' },
];

const OLD_APP_DESTINATIONS = [
	{ label: 'Public Gallery', expectedUrl: /\/gallery/ },
	{ label: 'Legacy Planning', expectedUrl: /dialog:settings/ },
	{ label: 'App Files', expectedUrl: /\/app\/apps/ },
];

test.describe('side menu', () => {
	test('lists the five items in design order with their destinations', async ({
		page,
	}) => {
		await page.goto(VISION_DASHBOARD_PATH);
		const mainNavigation = page.getByLabel('Main navigation');

		const navigationLinks = mainNavigation.getByRole('link');
		await expect(navigationLinks).toHaveCount(
			EXPECTED_MAIN_NAVIGATION_LINKS.length,
		);
		for (const [
			linkIndex,
			expectedLink,
		] of EXPECTED_MAIN_NAVIGATION_LINKS.entries()) {
			const navigationLink = navigationLinks.nth(linkIndex);
			await expect(navigationLink).toHaveAccessibleName(expectedLink.label);
			await expect(navigationLink).toHaveAttribute('href', expectedLink.href);
		}
		await expect(
			mainNavigation.getByRole('link', { name: 'Help' }),
		).toHaveAttribute('target', '_blank');
	});

	for (const oldAppDestination of OLD_APP_DESTINATIONS) {
		test(`${oldAppDestination.label} opens the old screen in the same tab without reloading the page`, async ({
			page,
		}) => {
			await page.goto(VISION_DASHBOARD_PATH);
			const mainNavigation = page.getByLabel('Main navigation');
			await expect(mainNavigation).toBeVisible();
			await markCurrentDocument(page);

			await mainNavigation
				.getByRole('link', { name: oldAppDestination.label })
				.click();

			await expect(page).toHaveURL(oldAppDestination.expectedUrl);
			await expectStillOnMarkedDocument(page);
		});
	}

	test('the account menu shows the account, opens above the divider as wide as the account row, and links to account settings', async ({
		page,
	}) => {
		const currentAccount = await openPageAndCaptureCurrentAccount(
			page,
			VISION_DASHBOARD_PATH,
		);
		const accountMenuTrigger = page.getByRole('button', {
			name: 'Account menu',
		});
		await expect(accountMenuTrigger).toContainText(
			currentAccount.primaryEmail.address,
		);
		const trimmedFullName = currentAccount.fullName?.trim() ?? '';
		if (trimmedFullName !== '') {
			await expect(accountMenuTrigger).toContainText(trimmedFullName);
		}

		await accountMenuTrigger.click();
		const accountSettingsLink = page.getByRole('menuitem', {
			name: 'Account settings',
		});
		await expect(accountSettingsLink).toBeVisible();
		const accountMenuPanel = page.locator('.pr-vision-account-menu-panel');
		const accountMenuTriggerBox = await accountMenuTrigger.boundingBox();
		const accountDividerBox = await page
			.locator(
				'.vision-shell__navigation-divider:not(.vision-shell__navigation-divider--below-brand)',
			)
			.boundingBox();

		// The panel scales in from 80%, so measure once the opening animation has finished.
		await expect
			.poll(async () => {
				const accountMenuPanelBox = await accountMenuPanel.boundingBox();
				return {
					left: Math.round(accountMenuPanelBox?.x ?? 0),
					width: Math.round(accountMenuPanelBox?.width ?? 0),
					bottom: Math.round(
						(accountMenuPanelBox?.y ?? 0) + (accountMenuPanelBox?.height ?? 0),
					),
				};
			})
			.toEqual({
				left: Math.round(accountMenuTriggerBox?.x ?? 0),
				width: Math.round(accountMenuTriggerBox?.width ?? 0),
				bottom: Math.round(accountDividerBox?.y ?? 0),
			});

		await accountSettingsLink.click();
		await expect(page).toHaveURL(/dialog:account/);
	});
});
