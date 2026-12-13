import path from 'node:path';
import { config as loadEnvironmentFile } from 'dotenv';

loadEnvironmentFile({
	path: path.join(__dirname, '..', '..', '.env'),
	quiet: true,
});

const DEFAULT_E2E_BASE_URL = 'https://local.permanent.org';

export const E2E_BASE_URL = process.env.E2E_BASE_URL ?? DEFAULT_E2E_BASE_URL;
export const E2E_SESSION_FILE_PATH = path.join(
	__dirname,
	'..',
	'.auth',
	'session.json',
);

// Tests are black-box, so these repeat the app's URLs on purpose instead of importing them.
export const VISION_DASHBOARD_PATH = '/app/dashboard';
export const VISION_DASHBOARD_FEATURE_FLAG = 'vision-dashboard';
export const LEGACY_APP_LOGIN_PATH = '/app/auth/login';
export const LEGACY_APP_PRIVATE_FILES_PATH = '/app/private';

export function readRequiredEnvironmentVariable(variableName: string): string {
	const variableValue = process.env[variableName]?.trim();
	if (variableValue === undefined || variableValue === '') {
		throw new Error(
			`${variableName} is not set. Add it to .env in the repo root (see e2e/README.md).`,
		);
	}
	return variableValue;
}
