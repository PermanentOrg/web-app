import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import * as Testing from '@root/test/testbedConfig';
import { cloneDeep } from 'lodash';

import { NavComponent } from '@core/components/nav/nav.component';
import { LeftMenuComponent } from '@core/components/left-menu/left-menu.component';
import { FolderVO, FolderType } from '@models/index';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import {
	VISION_DASHBOARD_FEATURE_FLAG,
	VISION_DASHBOARD_URL,
} from '@root/app/vision/vision-entry-points';
import { RightMenuComponent } from '../right-menu/right-menu.component';

describe('NavComponent', () => {
	let component: NavComponent;
	let fixture: ComponentFixture<NavComponent>;
	let enabledFeatureFlags: Set<string>;

	function openFolderInRightMenu(folder: FolderVO): void {
		const rightMenu: RightMenuComponent = fixture.debugElement.query(
			By.directive(RightMenuComponent),
		).componentInstance;
		rightMenu.currentFolder = folder;
		fixture.detectChanges();
	}

	beforeEach(async () => {
		const config = cloneDeep(Testing.BASE_TEST_CONFIG);
		enabledFeatureFlags = new Set([VISION_DASHBOARD_FEATURE_FLAG]);

		config.declarations.push(NavComponent);
		config.declarations.push(LeftMenuComponent);
		config.declarations.push(RightMenuComponent);
		config.providers.push({
			provide: FeatureFlagService,
			useValue: {
				isEnabled: (featureFlag: string) =>
					enabledFeatureFlags.has(featureFlag),
			},
		});

		TestBed.configureTestingModule(config).compileComponents();

		fixture = TestBed.createComponent(NavComponent);
		component = fixture.componentInstance;
		fixture.detectChanges();
	});

	it('should create', () => {
		expect(component).toBeTruthy();
	});

	it('should show the new folder button outside the special folders', () => {
		expect(component.canShowNewFolderButton(undefined)).toBeTrue();
		expect(
			component.canShowNewFolderButton(new FolderVO({ type: 'private' })),
		).toBeTrue();
	});

	(
		[
			'type.folder.root.share',
			'share-root',
			'type.folder.root.app',
			'app-root',
		] as FolderType[]
	).forEach((hiddenFolderType) => {
		it(`should hide the new folder button in ${hiddenFolderType}`, () => {
			expect(
				component.canShowNewFolderButton(
					new FolderVO({ type: hiddenFolderType }),
				),
			).toBeFalse();
		});
	});

	it('should offer the new app only in the private workspace', () => {
		(['private-root', 'type.folder.private'] as FolderType[]).forEach(
			(privateFolderType) => {
				expect(
					component.canShowNewAppLink(
						new FolderVO({ type: privateFolderType }),
					),
				).toBeTrue();
			},
		);
		(['public', 'share-root', 'app'] as FolderType[]).forEach(
			(otherFolderType) => {
				expect(
					component.canShowNewAppLink(new FolderVO({ type: otherFolderType })),
				).toBeFalse();
			},
		);

		expect(component.canShowNewAppLink(undefined)).toBeFalse();
	});

	it('should hide the new app button while its feature flag is off', () => {
		enabledFeatureFlags.clear();

		expect(
			component.canShowNewAppLink(new FolderVO({ type: 'private-root' })),
		).toBeFalse();
	});

	it('should not render the new app button while its feature flag is off', () => {
		enabledFeatureFlags.clear();
		openFolderInRightMenu(new FolderVO({ type: 'private-root' }));

		expect(fixture.nativeElement.querySelector('.new-app-link')).toBeNull();
	});

	it('should link the new app button to the new dashboard inside this app', () => {
		openFolderInRightMenu(new FolderVO({ type: 'private-root' }));

		const newAppLink: HTMLAnchorElement =
			fixture.nativeElement.querySelector('.new-app-link');

		expect(newAppLink.textContent.trim()).toBe('Try out the new app');
		expect(newAppLink.getAttribute('href')).toBe(VISION_DASHBOARD_URL);
	});
});
