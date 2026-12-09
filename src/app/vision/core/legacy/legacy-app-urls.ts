// Every old screen the new code links to lives here, so they are easy to find and delete.
export const LEGACY_LOGIN_URL = '/app/auth/login';
export const LEGACY_PRIVATE_FILES_URL = '/app/private';
export const LEGACY_PUBLIC_GALLERY_URL = '/gallery';
// The archive settings dialog opens on the tab named by the URL fragment.
export const LEGACY_LEGACY_PLANNING_URL =
	'/app/(private//dialog:settings)#legacy-planning';
export const LEGACY_APP_FILES_URL = '/app/apps';
export const LEGACY_ACCOUNT_SETTINGS_URL = '/app/(private//dialog:account)';
export const LEGACY_HELP_DESK_URL =
	'https://desk.zoho.com/portal/permanent/home';

// Every `/app/...` route switches to the archive named by `targetArchiveNbr` before it opens.
export function buildLegacySwitchToArchiveUrl(archiveNbr: string): string {
	const switchToArchiveSearchParams = new URLSearchParams({
		targetArchiveNbr: archiveNbr,
	});
	return `${LEGACY_PRIVATE_FILES_URL}?${switchToArchiveSearchParams.toString()}`;
}
