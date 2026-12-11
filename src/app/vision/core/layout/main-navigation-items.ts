import {
	IconDefinition,
	faBuildingColumns,
	faGrid2Plus,
	faHandHoldingHeart,
	faHouse,
	faLifeRing,
} from '@fortawesome/pro-regular-svg-icons';
import { VISION_DASHBOARD_URL } from '../../vision-entry-points';
import {
	LEGACY_APP_FILES_URL,
	LEGACY_HELP_DESK_URL,
	LEGACY_LEGACY_PLANNING_URL,
	LEGACY_PUBLIC_GALLERY_URL,
} from '../legacy/legacy-app-urls';

export type MainNavigationDestination =
	| { kind: 'vision-page'; url: string }
	| { kind: 'legacy-page'; url: string }
	| { kind: 'external-page'; url: string };

export interface MainNavigationItem {
	label: string;
	icon: IconDefinition;
	destination: MainNavigationDestination;
}

export const MAIN_NAVIGATION_ITEMS: readonly MainNavigationItem[] = [
	{
		label: 'Home',
		icon: faHouse,
		destination: { kind: 'vision-page', url: VISION_DASHBOARD_URL },
	},
	{
		label: 'Public Gallery',
		icon: faBuildingColumns,
		destination: { kind: 'legacy-page', url: LEGACY_PUBLIC_GALLERY_URL },
	},
	{
		label: 'Legacy Planning',
		icon: faHandHoldingHeart,
		destination: { kind: 'legacy-page', url: LEGACY_LEGACY_PLANNING_URL },
	},
	{
		label: 'App Files',
		icon: faGrid2Plus,
		destination: { kind: 'legacy-page', url: LEGACY_APP_FILES_URL },
	},
	{
		label: 'Help',
		icon: faLifeRing,
		destination: { kind: 'external-page', url: LEGACY_HELP_DESK_URL },
	},
];
