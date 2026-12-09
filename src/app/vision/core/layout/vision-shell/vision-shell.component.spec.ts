import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { signal } from '@angular/core';
import { DefaultUrlSerializer, Router, UrlTree } from '@angular/router';
import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { of } from 'rxjs';
import { CurrentAccountFacade } from '../../account/current-account.facade';
import {
	LEGACY_APP_FILES_URL,
	LEGACY_HELP_DESK_URL,
	LEGACY_LEGACY_PLANNING_URL,
	LEGACY_PUBLIC_GALLERY_URL,
} from '../../legacy/legacy-app-urls';
import { VISION_DASHBOARD_URL } from '../../../vision-entry-points';
import { VisionShellComponent } from './vision-shell.component';

const urlSerializer = new DefaultUrlSerializer();

describe('VisionShellComponent', () => {
	let isHandsetLayout: boolean;

	beforeEach(async () => {
		isHandsetLayout = false;
		await MockBuilder(VisionShellComponent)
			.mock(Router, {
				parseUrl: (url: string) => urlSerializer.parse(url),
			})
			.mock(CurrentAccountFacade, {
				currentAccountLoadState: signal({ status: 'loading' as const }),
			})
			.mock(BreakpointObserver, {
				observe: () =>
					of({ matches: isHandsetLayout, breakpoints: {} } as BreakpointState),
			});
	});

	function findNavigationLink(linkLabel: string) {
		const matchingNavigationLink = ngMocks
			.findAll('[aria-label="Main navigation"] a')
			.find(
				(navigationLink) => ngMocks.formatText(navigationLink) === linkLabel,
			);
		if (matchingNavigationLink === undefined) {
			throw new Error(`No navigation link labelled ${linkLabel}`);
		}
		return matchingNavigationLink;
	}

	function readInAppDestination(linkLabel: string): string {
		return urlSerializer.serialize(
			ngMocks.input<UrlTree>(findNavigationLink(linkLabel), 'routerLink'),
		);
	}

	it('should link to the new dashboard and the old screens without leaving the app', () => {
		MockRender(VisionShellComponent);

		expect(readInAppDestination('Home')).toBe(VISION_DASHBOARD_URL);
		expect(readInAppDestination('Public Gallery')).toBe(
			LEGACY_PUBLIC_GALLERY_URL,
		);

		expect(readInAppDestination('Legacy Planning')).toBe(
			LEGACY_LEGACY_PLANNING_URL,
		);

		expect(readInAppDestination('App Files')).toBe(LEGACY_APP_FILES_URL);
	});

	it('should open the help desk in a new tab', () => {
		MockRender(VisionShellComponent);

		const helpLink = findNavigationLink('Help');

		expect(helpLink.attributes.href).toBe(LEGACY_HELP_DESK_URL);
		expect(helpLink.attributes.target).toBe('_blank');
	});

	it('should hide the menu button on wide screens', () => {
		MockRender(VisionShellComponent);

		expect(ngMocks.findAll('[aria-label="Open navigation menu"]').length).toBe(
			0,
		);
	});

	it('should show a menu button on phones', () => {
		isHandsetLayout = true;
		MockRender(VisionShellComponent);

		expect(ngMocks.findAll('[aria-label="Open navigation menu"]').length).toBe(
			1,
		);
	});
});
