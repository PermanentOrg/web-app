import { NgModule, ComponentFactoryResolver } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { GoogleMapsModule } from '@angular/google-maps';
import { InViewportModule } from 'ng-in-viewport';

import { SharedModule } from '@shared/shared.module';

import { FileListComponent } from '@fileBrowser/components/file-list/file-list.component';
import { FileListItemComponent } from '@fileBrowser/components/file-list-item/file-list-item.component';
import { FileViewerComponent } from '@fileBrowser/components/file-viewer/file-viewer.component';
import { VideoComponent } from '@shared/components/video/video.component';
import { SharingComponent } from '@fileBrowser/components/sharing/sharing.component';
import {
	FontAwesomeModule,
	FaIconLibrary,
} from '@fortawesome/angular-fontawesome';
import { faFileArchive } from '@fortawesome/free-solid-svg-icons';
import { EdtfDateDisplayComponent } from '@shared/components/edtf-date-display/edtf-date-display.component';
import { FolderViewComponent } from './components/folder-view/folder-view.component';
import { PublishComponent } from './components/publish/publish.component';
import { FolderDescriptionComponent } from './components/folder-description/folder-description.component';
import { SidebarComponent } from './components/sidebar/sidebar.component';
import { FileListControlsComponent } from './components/file-list-controls/file-list-controls.component';
import { EditTagsComponent } from './components/edit-tags/edit-tags.component';
import { LocationPickerComponent } from './components/location-picker/location-picker.component';
import { SidebarViewOptionComponent } from './components/sidebar-view-option/sidebar-view-option.component';
import { SharingDialogComponent } from './components/sharing-dialog/sharing-dialog.component';

import { DownloadButtonComponent } from './components/download-button/download-button.component';
import { SidebarDatePickerComponent } from './components/sidebar-date-picker/sidebar-date-picker.component';
import { SidebarLocationComponent } from './components/sidebar-location/sidebar-location.component';
import { SidebarUncertainLocationComponent } from './components/sidebar-uncertain-location/sidebar-uncertain-location.component';
import { DownloadOptionsComponent } from './components/download-options/download-options.component';
import { RecordPreviewStateComponent } from './components/record-preview-state/record-preview-state.component';
import { RecordConversionStatusComponent } from './components/record-conversion-status/record-conversion-status.component';
import { RecordConversionActionsComponent } from './components/record-conversion-actions/record-conversion-actions.component';
import { RecordTypeThumbnailComponent } from './components/record-type-thumbnail/record-type-thumbnail.component';

@NgModule({
	imports: [
		CommonModule,
		RouterModule,
		SharedModule,
		GoogleMapsModule,
		InViewportModule,
		FontAwesomeModule,
		SidebarDatePickerComponent,
		SidebarLocationComponent,
		SidebarUncertainLocationComponent,
		RecordPreviewStateComponent,
		RecordConversionStatusComponent,
		RecordConversionActionsComponent,
		DownloadOptionsComponent,
		RecordTypeThumbnailComponent,
		EdtfDateDisplayComponent,
	],
	exports: [
		FileListComponent,
		FileListItemComponent,
		FileViewerComponent,
		VideoComponent,
		SidebarComponent,
		FileListControlsComponent,
		EditTagsComponent,
		LocationPickerComponent,
		SharingDialogComponent,
	],
	declarations: [
		FileListComponent,
		FileListItemComponent,
		FileListControlsComponent,
		FileViewerComponent,
		FolderViewComponent,
		VideoComponent,
		SharingComponent,
		PublishComponent,
		FolderDescriptionComponent,
		SidebarComponent,
		EditTagsComponent,
		LocationPickerComponent,
		SidebarViewOptionComponent,
		SharingDialogComponent,
		DownloadButtonComponent,
	],
})
export class FileBrowserComponentsModule {
	constructor(
		resolver: ComponentFactoryResolver,
		private library: FaIconLibrary,
	) {
		library.addIcons(faFileArchive);
	}
}
