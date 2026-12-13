import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { chromium, request } from '@playwright/test';
import {
	E2E_BASE_URL,
	E2E_SESSION_FILE_PATH,
	LEGACY_APP_LOGIN_PATH,
	LEGACY_APP_PRIVATE_FILES_PATH,
	VISION_DASHBOARD_FEATURE_FLAG,
	readRequiredEnvironmentVariable,
} from './support/e2e-environment';

const SIGN_IN_TIMEOUT_MILLISECONDS = 60_000;

async function assertVisionFeatureFlagIsOn(): Promise<void> {
	const stelaRequestContext = await request.newContext({
		baseURL: E2E_BASE_URL,
		ignoreHTTPSErrors: true,
	});
	try {
		const featureFlagsResponse = await stelaRequestContext.get(
			'/api/v2/feature-flags',
		);
		const featureFlagsBody = (await featureFlagsResponse.json()) as {
			items: { name: string }[];
		};
		const isVisionFeatureFlagOn = featureFlagsBody.items.some(
			(featureFlag) => featureFlag.name === VISION_DASHBOARD_FEATURE_FLAG,
		);
		if (!isVisionFeatureFlagOn) {
			throw new Error(
				`The ${VISION_DASHBOARD_FEATURE_FLAG} feature flag is off in ${E2E_BASE_URL}. Turn it on first (see e2e/README.md).`,
			);
		}
	} finally {
		await stelaRequestContext.dispose();
	}
}

async function signInThroughLegacyAppAndSaveSession(): Promise<void> {
	const accountEmail = readRequiredEnvironmentVariable('E2E_ACCOUNT_EMAIL');
	const accountPassword = readRequiredEnvironmentVariable(
		'E2E_ACCOUNT_PASSWORD',
	);

	const browser = await chromium.launch();
	try {
		const browserContext = await browser.newContext({
			baseURL: E2E_BASE_URL,
			ignoreHTTPSErrors: true,
		});
		const page = await browserContext.newPage();
		await page.goto(LEGACY_APP_LOGIN_PATH);
		await page
			.getByRole('textbox', { name: 'Email Address' })
			.fill(accountEmail);
		await page.locator('input[type="password"]').fill(accountPassword);
		await page.getByRole('button', { name: 'Sign in', exact: true }).click();
		await page.waitForURL(`**${LEGACY_APP_PRIVATE_FILES_PATH}**`, {
			timeout: SIGN_IN_TIMEOUT_MILLISECONDS,
		});

		mkdirSync(path.dirname(E2E_SESSION_FILE_PATH), { recursive: true });
		await browserContext.storageState({ path: E2E_SESSION_FILE_PATH });
	} finally {
		await browser.close();
	}
}

export default async function prepareSignedInSession(): Promise<void> {
	await assertVisionFeatureFlagIsOn();
	await signInThroughLegacyAppAndSaveSession();
}
