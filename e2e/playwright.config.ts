import { defineConfig, devices } from '@playwright/test';
import { E2E_BASE_URL, E2E_SESSION_FILE_PATH } from './support/e2e-environment';

export default defineConfig({
	testDir: './tests',
	outputDir: './test-results',
	globalSetup: './global-setup.ts',
	// Every spec shares one account, and switching archives changes that account's state.
	fullyParallel: false,
	workers: 1,
	forbidOnly: Boolean(process.env.CI),
	retries: 0,
	reporter: [
		['list'],
		['html', { outputFolder: './playwright-report', open: 'never' }],
	],
	use: {
		baseURL: E2E_BASE_URL,
		storageState: E2E_SESSION_FILE_PATH,
		// devenv serves a locally generated certificate.
		ignoreHTTPSErrors: true,
		trace: 'retain-on-failure',
		screenshot: 'only-on-failure',
	},
	projects: [
		{
			name: 'desktop',
			use: {
				...devices['Desktop Chrome'],
				viewport: { width: 1440, height: 900 },
			},
			testIgnore: /phone\.spec\.ts/,
		},
		{
			name: 'phone',
			use: { ...devices['Pixel 7'] },
			testMatch: /phone\.spec\.ts/,
		},
	],
});
