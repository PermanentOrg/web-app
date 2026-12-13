import {
	Component,
	AfterViewInit,
	ViewChild,
	Optional,
	OnDestroy,
} from '@angular/core';
import { SidebarActionPortalService } from '@core/services/sidebar-action-portal/sidebar-action-portal.service';
import { CdkPortalOutlet } from '@angular/cdk/portal';
import { NotificationService } from '@root/app/notifications/services/notification.service';
import { EventService } from '@shared/services/event/event.service';
import { DialogCdkService } from '@root/app/dialog-cdk/dialog-cdk.service';
import { NotificationDialogComponent } from '@root/app/notifications/components/notification-dialog/notification-dialog.component';
import { Overlay } from '@angular/cdk/overlay';
import { FolderVO } from '@models/folder-vo';
import {
	isAppsRootFolder,
	isPrivateFolder,
	isShareRootFolder,
} from '@models/folder-type';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import {
	VISION_DASHBOARD_FEATURE_FLAG,
	VISION_DASHBOARD_URL,
} from '@root/app/vision/vision-entry-points';

@Component({
	selector: 'pr-nav',
	templateUrl: './nav.component.html',
	styleUrls: ['./nav.component.scss'],
	standalone: false,
})
export class NavComponent implements AfterViewInit, OnDestroy {
	hambugerMenuVisible: boolean;
	rightMenuVisible: boolean;

	@ViewChild(CdkPortalOutlet) portalOutlet: CdkPortalOutlet;

	public readonly visionDashboardUrl = VISION_DASHBOARD_URL;

	constructor(
		private event: EventService,
		private overlay: Overlay,
		@Optional() private portalService: SidebarActionPortalService,
		@Optional() public notificationService: NotificationService,
		@Optional() private dialog: DialogCdkService,
		private featureFlagService: FeatureFlagService,
	) {}

	ngAfterViewInit() {
		if (this.portalService) {
			this.portalService.provideOutlet(this.portalOutlet);
		}
	}

	ngOnDestroy() {
		if (this.portalService) {
			this.portalService.dispose(this.portalOutlet);
		}
	}

	showHamburgerMenu() {
		this.event.dispatch({
			action: 'open_archive_menu',
			entity: 'account',
		});
		this.hambugerMenuVisible = true;
	}

	hideHamburgerMenu() {
		this.hambugerMenuVisible = false;
	}

	showRightMenu() {
		this.rightMenuVisible = true;
	}

	hideRightMenu() {
		this.rightMenuVisible = false;
	}

	canShowNewFolderButton(currentFolder: FolderVO | undefined): boolean {
		return (
			!isShareRootFolder(currentFolder) && !isAppsRootFolder(currentFolder)
		);
	}

	canShowNewAppLink(currentFolder: FolderVO | undefined): boolean {
		return (
			this.featureFlagService.isEnabled(VISION_DASHBOARD_FEATURE_FLAG) &&
			isPrivateFolder(currentFolder)
		);
	}

	showNotificationMenu() {
		try {
			this.dialog.open(NotificationDialogComponent, {
				height: 'fullscreen',
				panelClass: 'notification-dialog',
				positionStrategy: this.overlay.position().global().right('0'),
			});
		} catch (err) {}
	}
}
