import type { Page } from '@playwright/test';

export interface StelaOwnedArchive {
	archiveId: string;
	archiveNbr: string;
	name: string;
}

export interface StelaChecklistItem {
	id: string;
	title: string;
	completed: boolean;
}

export interface StelaCurrentAccount {
	fullName: string | null;
	primaryEmail: { address: string };
}

export interface DashboardStelaData {
	ownedArchives: StelaOwnedArchive[];
	checklistItems: StelaChecklistItem[];
}

function isStelaGetRequest(
	requestUrl: string,
	requestMethod: string,
	stelaPath: string,
): boolean {
	return (
		requestMethod === 'GET' &&
		new URL(requestUrl).pathname === `/api/v2${stelaPath}`
	);
}

export async function openDashboardAndCaptureStelaData(
	page: Page,
	dashboardPath: string,
): Promise<DashboardStelaData> {
	const ownedArchivesResponse = page.waitForResponse((response) =>
		isStelaGetRequest(response.url(), response.request().method(), '/archives'),
	);
	const checklistResponse = page.waitForResponse((response) =>
		isStelaGetRequest(
			response.url(),
			response.request().method(),
			'/events/checklist',
		),
	);
	await page.goto(dashboardPath);
	const ownedArchivesBody = (await (await ownedArchivesResponse).json()) as {
		items: StelaOwnedArchive[];
	};
	const checklistBody = (await (await checklistResponse).json()) as {
		checklistItems: StelaChecklistItem[];
	};
	return {
		ownedArchives: ownedArchivesBody.items,
		checklistItems: checklistBody.checklistItems,
	};
}

export async function openPageAndCaptureCurrentAccount(
	page: Page,
	pagePath: string,
): Promise<StelaCurrentAccount> {
	const currentAccountResponse = page.waitForResponse((response) =>
		isStelaGetRequest(
			response.url(),
			response.request().method(),
			'/accounts/me',
		),
	);
	await page.goto(pagePath);
	const currentAccountBody = (await (await currentAccountResponse).json()) as {
		data: StelaCurrentAccount;
	};
	return currentAccountBody.data;
}

export function buildExpectedSwitchToArchiveHref(
	legacyPrivateFilesPath: string,
	archiveNbr: string,
): string {
	return `${legacyPrivateFilesPath}?${new URLSearchParams({ targetArchiveNbr: archiveNbr }).toString()}`;
}
