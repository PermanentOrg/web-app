import { Injectable } from '@angular/core';
import { partition } from 'lodash';
import { Subject, firstValueFrom } from 'rxjs';
import debug from 'debug';

import { ApiService } from '@shared/services/api/api.service';
import { ShareLinksApiService } from '@root/app/share-links/services/share-links-api.service';
import { DataService } from '@shared/services/data/data.service';
import { MessageService } from '@shared/services/message/message.service';

import {
	FolderVO,
	RecordVO,
	ItemVO,
	FolderVOData,
	RecordVOData,
	ShareVO,
	locationQualifiersFromPrecision,
} from '@root/app/models';

import { ShareLink } from '@root/app/share-links/models/share-link';

import {
	FolderResponse,
	RecordResponse,
	ShareResponse,
} from '@shared/services/api/index.repo';
import {
	PromptButton,
	PromptService,
} from '@shared/services/prompt/prompt.service';
import { FolderPickerOperations } from '@core/components/folder-picker/folder-picker.component';
import { AccountService } from '@shared/services/account/account.service';
import { DeviceService } from '@shared/services/device/device.service';
import { SecretsService } from '@shared/services/secrets/secrets.service';
import { DialogCdkService } from '@root/app/dialog-cdk/dialog-cdk.service';

import type { KeysOfType } from '@shared/utilities/keysoftype';
import { EventService } from '@shared/services/event/event.service';
import { SharingComponent } from '@fileBrowser/components/sharing/sharing.component';
import { PublishComponent } from '@fileBrowser/components/publish/publish.component';
import { EditTagsComponent } from '@fileBrowser/components/edit-tags/edit-tags.component';
import { LocationPickerComponent } from '@fileBrowser/components/location-picker/location-picker.component';
import {
	UncertainLocationPickerComponent,
	UncertainLocationPickerData,
	UncertainLocationResult,
} from '@fileBrowser/components/uncertain-location-picker/uncertain-location-picker.component';
import {
	CoordinatePickerComponent,
	CoordinatePickerData,
	CoordinatePickerResult,
} from '@fileBrowser/components/coordinate-picker/coordinate-picker.component';
import {
	Coordinates,
	coordinatesFromLocation,
} from '@shared/utilities/coordinates';
import {
	buildCoordinatesLocationInput,
	buildPlaceLocationInput,
} from '@shared/utilities/stela-location-input';
import type { StelaLocationInput } from '@shared/services/api/record.repo';
import { FeatureFlagService } from '@root/app/feature-flag/services/feature-flag.service';
import {
	GooglePlacesService,
	PlaceDetails,
} from '@shared/services/google-places/google-places.service';
import { SharingDialogComponent } from '@fileBrowser/components/sharing-dialog/sharing-dialog.component';
import { FolderPickerService } from '../folder-picker/folder-picker.service';

export const ItemActions: { [key: string]: PromptButton } = {
	Rename: {
		buttonName: 'rename',
		buttonText: 'Rename',
	},
	Copy: {
		buttonName: 'copy',
		buttonText: 'Copy',
	},
	Move: {
		buttonName: 'move',
		buttonText: 'Move',
	},
	Download: {
		buttonName: 'download',
		buttonText: 'Download',
	},
	Delete: {
		buttonName: 'delete',
		buttonText: 'Delete',
		class: 'btn-danger',
	},
	Share: {
		buttonName: 'share',
		buttonText: 'Share',
	},
	Unshare: {
		buttonName: 'delete',
		buttonText: 'Remove',
		class: 'btn-danger',
	},
	Publish: {
		buttonName: 'publish',
		buttonText: 'Publish',
	},
	GetLink: {
		buttonName: 'publish',
		buttonText: 'Get link',
	},
	SetFolderView: {
		buttonName: 'setFolderView',
		buttonText: 'Set folder view',
	},
	Tags: {
		buttonName: 'tags',
		buttonText: 'Keywords',
	},
};

export type ActionType =
	| 'delete'
	| 'rename'
	| 'share'
	| 'publish'
	| 'download'
	| 'copy'
	| 'move'
	| 'setFolderView'
	| 'tags';

type EditServiceClipboardOperation = 'copy' | 'move';

interface EditServiceClipboard {
	items: ItemVO[];
	operation: EditServiceClipboardOperation;
}

@Injectable({
	providedIn: 'root',
})
export class EditService {
	private clipboard: EditServiceClipboard;

	private deleteSubject = new Subject<void>();
	public deleteNotifier$ = this.deleteSubject.asObservable();

	private isGoogleMapsApiLoaded = false;
	private googleMapsLoadedPromise: Promise<void>;
	private googleMapsLoadedResolve: () => void;

	private debug = debug('service:editService');

	constructor(
		private api: ApiService,
		private shareApi: ShareLinksApiService,
		private message: MessageService,
		private folderPicker: FolderPickerService,
		private dataService: DataService,
		private prompt: PromptService,
		private accountService: AccountService,
		private dialog: DialogCdkService,
		private device: DeviceService,
		private secrets: SecretsService,
		private event: EventService,
		private feature: FeatureFlagService,
		private googlePlaces: GooglePlacesService,
	) {
		this.loadGoogleMapsApi();
	}

	loadGoogleMapsApi() {
		if (window.doNotLoadGoogleMapsAPI) {
			this.debug('Google Maps API disabled in testing environment');
			return;
		}

		if (window.google?.maps) {
			this.debug('Google Maps API already loaded, skipping');
			this.isGoogleMapsApiLoaded = true;
			return;
		}

		if (!this.isGoogleMapsApiLoaded) {
			const { promise, resolve } = Promise.withResolvers<void>();
			this.googleMapsLoadedPromise = promise;
			this.googleMapsLoadedResolve = resolve;

			const script = document.createElement('script');
			const callbackName = '__gmapsLoaded';
			const apiKey = this.secrets.get('GOOGLE_API_KEY');
			script.src = `https://maps.googleapis.com/maps/api/js?key=${apiKey}&callback=${callbackName}&libraries=places`;
			script.defer = true;
			script.async = true;

			window[callbackName] = () => {
				this.isGoogleMapsApiLoaded = true;
				this.googleMapsLoadedResolve();
				this.debug('Google Maps API loaded');
			};

			document.head.appendChild(script);
		}
	}

	async waitForGoogleMapsApi() {
		if (this.isGoogleMapsApiLoaded) {
			return await Promise.resolve();
		} else {
			return await this.googleMapsLoadedPromise;
		}
	}

	sendToClipboard(items: ItemVO[], operation: EditServiceClipboardOperation) {
		this.clipboard = {
			items,
			operation,
		};
	}

	promptForAction(items: ItemVO[], actions: PromptButton[] = []) {
		const { promise, resolve } = Promise.withResolvers();

		let title;

		if (items.length > 1) {
			title = `${items.length} items selected`;
		} else {
			title = items[0].displayName;
		}

		if (actions.length) {
			this.prompt
				.promptButtons(actions, title, promise)
				.then((value: ActionType) => {
					this.handleAction(items, value, resolve);
				})
				.catch();
		} else {
			try {
				this.prompt.confirm(
					'OK',
					title,
					null,
					null,
					`<p>No actions available</p>`,
				);
			} catch (err) {}
		}
	}

	async handleAction(
		items: ItemVO[],
		value: ActionType,
		resolve: (value?: unknown) => void,
	) {
		try {
			switch (value) {
				case 'delete':
					await this.deleteItems(items);
					this.dataService.refreshCurrentFolder();
					resolve(undefined);
					break;
				case 'move':
					resolve(undefined);
					this.openFolderPicker(items, FolderPickerOperations.Move);
					break;
				case 'copy':
					resolve(undefined);
					this.openFolderPicker(items, FolderPickerOperations.Copy);
					break;
				case 'download':
					resolve(undefined);
					if (items.length === 1) {
						const item = items[0];
						if (item instanceof RecordVO) {
							this.dataService.downloadFile(item);
						}
					}
					break;
				case 'publish':
					resolve(undefined);
					this.openPublishDialog(items[0]);
					break;
				case 'share': {
					const response: ShareResponse = await this.api.share.getShareLink(
						items[0],
					);
					const newShareLink = await this.fetchShareLinkFromResponse(response);

					resolve(undefined);
					this.dialog.open(SharingComponent, {
						data: {
							item: items[0],
							link: response.getShareByUrlVO(),
							newShare: newShareLink,
						},
					});
					break;
				}
				default:
					resolve(undefined);
			}
		} catch (err) {
			if (err instanceof FolderResponse || err instanceof RecordResponse) {
				this.message.showError({ message: err.getMessage(), translate: true });
			}
			resolve(undefined);
		}
	}

	async createFolder(
		folderName: string,
		parentFolder: FolderVO,
	): Promise<FolderVO | FolderResponse> {
		const newFolder = new FolderVO({
			parentFolderId: parentFolder.folderId,
			parentFolder_linkId: parentFolder.folder_linkId,
			displayName: folderName,
		});

		return await this.api.folder
			.post([newFolder])
			.then((response: FolderResponse) => response.getFolderVO());
	}

	async deleteItems(
		items: any[],
	): Promise<FolderResponse | RecordResponse | any> {
		items.forEach((i) => (i.isPendingAction = true));

		const [folders, records] = partition(items, 'isFolder') as [
			FolderVO[],
			RecordVO[],
		];

		const promises: Array<Promise<any>> = [];

		if (folders.length) {
			promises.push(this.api.folder.delete(folders));
		} else {
			promises.push(Promise.resolve());
		}

		if (records.length) {
			promises.push(this.api.record.delete(records));
		} else {
			promises.push(Promise.resolve());
		}

		try {
			await Promise.all(promises);
			this.dataService.hideItemsInCurrentFolder(items);
			this.deleteSubject.next();
		} catch (err) {
			items.forEach((i) => (i.isPendingAction = false));
			throw err;
		} finally {
			this.accountService.refreshAccountDebounced();
			this.dataService.refreshCurrentFolder();
		}
	}

	async unshareItem(item: ItemVO) {
		const shareVO = new ShareVO({
			folder_linkId: item.folder_linkId,
			archiveId: this.accountService.getArchive().archiveId,
		});

		await this.api.share.remove(shareVO);
		this.dataService.itemUnshared(item);
	}

	public async saveItemVoProperty(
		item: ItemVO,
		property: KeysOfType<ItemVO, string>,
		value: string,
	) {
		const newData: Partial<ItemVO> = {};
		newData[property] = value;
		await this.saveItemVoProperties(item, newData, [property]);
	}

	public async saveItemVoProperties(
		item: ItemVO,
		changes: Partial<ItemVO>,
		whitelist: (keyof ItemVO)[],
	) {
		if (!item) {
			return;
		}

		const originalValues: Record<string, unknown> = {};
		Object.keys(changes).forEach((key) => {
			originalValues[key] = item[key];
		});

		try {
			item.update(changes);
			await this.updateItems([item], whitelist);
		} catch (err) {
			this.restoreItemValues(item, originalValues);

			if (err instanceof FolderResponse || err instanceof RecordResponse) {
				this.message.showError({
					message: err.getMessage(),
					translate: true,
				});
			} else {
				console.error('Failed to save item property', err);
				this.message.showError({
					message: 'error.generic.update_fail',
					translate: true,
				});
			}
		}
	}

	// update() skips undefined values, so unset fields are cleared by hand.
	private restoreItemValues(
		item: ItemVO,
		originalValues: Record<string, unknown>,
	): void {
		item.update(originalValues as Partial<ItemVO>);
		Object.keys(originalValues).forEach((key) => {
			if (originalValues[key] === undefined) {
				item[key] = undefined;
			}
		});
	}

	async updateItems(
		items: any[],
		whitelist?: (keyof ItemVO)[],
	): Promise<FolderResponse | RecordResponse | any> {
		const folders: FolderVO[] = [];
		const records: RecordVO[] = [];

		const itemsByLinkId: { [key: number]: ItemVO } = {};

		const recordsByRecordId: Map<number, RecordVO> = new Map();
		// Keyed by a stringified folderId: the Stela update response returns
		// folderId as a string while the in-memory folder holds a number, so we
		// normalize both sides to match them reliably.
		const foldersByFolderId: Map<string, FolderVO> = new Map();

		items.forEach((item) => {
			item.isFolder ? folders.push(item) : records.push(item);
			itemsByLinkId[item.folder_linkId] = item;
			if (item instanceof RecordVO) {
				if (item.recordId) {
					recordsByRecordId.set(item.recordId, item);
				}
			} else if (item.folderId) {
				foldersByFolderId.set(String(item.folderId), item);
			}
		});

		const promises: Array<Promise<any>> = [];

		promises.push(this.updateFolders(folders, whitelist));

		promises.push(this.updateRecords(records, whitelist));

		return await Promise.all(promises).then((results) => {
			const [folderResponse, recordResponse] = results as [
				FolderResponse,
				RecordVO[],
			];
			if (folderResponse) {
				folderResponse.getFolderVOs().forEach((updatedItem) => {
					const newData: FolderVOData = {
						updatedDT: updatedItem.updatedDT,
					};

					if (updatedItem.TimezoneVO) {
						newData.TimezoneVO = updatedItem.TimezoneVO;
					}

					if (updatedItem.displayTime) {
						newData.displayTime = updatedItem.displayTime;
					}

					if (updatedItem.timezone) {
						newData.timezone = updatedItem.timezone;
					}

					if (updatedItem.displayDT) {
						newData.displayDT = updatedItem.displayDT;
					}

					if (updatedItem.displayEndDT) {
						newData.displayEndDT = updatedItem.displayEndDT;
					}

					const folder =
						(itemsByLinkId[updatedItem.folder_linkId] as FolderVO) ||
						foldersByFolderId.get(String(updatedItem.folderId));
					// Guard against a response VO that maps to no in-memory folder so a
					// lookup miss can never crash an otherwise-successful save.
					folder?.update(newData);
				});
			}

			if (recordResponse && recordResponse.length > 0) {
				const res = recordResponse[0];

				const newData: RecordVOData = {
					updatedDT: res.updatedDT,
				};

				if (res.TimezoneVO) {
					newData.TimezoneVO = res.TimezoneVO;
				}

				if (res.displayTime) {
					newData.displayTime = res.displayTime;
				}

				if (res.timezone) {
					newData.timezone = res.timezone;
				}

				if (res.displayDT) {
					newData.displayDT = res.displayDT;
				}

				const record =
					itemsByLinkId[res.folder_linkId] ||
					recordsByRecordId.get(res.recordId);

				record.update(newData);
			}
		});
	}

	async moveItems(
		items: ItemVO[],
		destination: FolderVO,
	): Promise<FolderResponse | RecordResponse | any> {
		const folders: FolderVO[] = [];
		const records: RecordVO[] = [];

		const itemsByLinkId: { [key: number]: ItemVO } = {};

		items.forEach((item) => {
			item instanceof FolderVO ? folders.push(item) : records.push(item);
			itemsByLinkId[item.folder_linkId] = item;
			item.isPendingAction = true;
		});

		const promises: Array<Promise<any>> = [];

		if (folders.length) {
			promises.push(this.api.folder.move(folders, destination));
		} else {
			promises.push(Promise.resolve());
		}

		if (records.length) {
			promises.push(this.api.record.move(records, destination));
		} else {
			promises.push(Promise.resolve());
		}

		return await Promise.all(promises)
			.then((results) => {
				this.dataService.hideItemsInCurrentFolder(items);
				this.event.dispatch({
					entity: 'record',
					action: 'move',
				});
				return results;
			})
			.catch((err) => {
				items.forEach((item) => (item.isPendingAction = false));
				throw err;
			});
	}

	async copyItems(
		items: any[],
		destination: FolderVO,
	): Promise<FolderResponse | RecordResponse | any> {
		const folders: FolderVO[] = [];
		const records: RecordVO[] = [];

		const itemsByLinkId: { [key: number]: ItemVO } = {};

		items.forEach((item) => {
			item.isFolder ? folders.push(item) : records.push(item);
			itemsByLinkId[item.folder_linkId] = item;
		});

		const promises: Array<Promise<any>> = [];

		if (folders.length) {
			promises.push(this.api.folder.copy(folders, destination));
		} else {
			promises.push(Promise.resolve());
		}

		if (records.length) {
			promises.push(this.api.record.copy(records, destination));
		} else {
			promises.push(Promise.resolve());
		}

		Promise.all(promises).then(() => {
			this.event.dispatch({
				entity: 'record',
				action: 'copy',
			});
			this.accountService.refreshAccountDebounced();
		});

		return await Promise.all(promises);
	}

	async openShareDialog(item: ItemVO) {
		if (this.device.isMobile()) {
			try {
				const response = await this.api.share.getShareLink(item);
				const newShareLink = await this.fetchShareLinkFromResponse(response);
				this.dialog.open(SharingComponent, {
					panelClass: 'dialog',
					data: {
						item,
						link: response.getShareByUrlVO(),
						newShare: newShareLink,
					},
				});
			} catch (err) {}
		} else {
			try {
				const newShareLink = await this.getShareLinkByItemId(item);
				this.dialog.open(SharingDialogComponent, {
					data: {
						item,
						newShare: newShareLink,
					},
					width: '600px',
					panelClass: 'dialog',
				});
			} catch (err) {}
		}
	}

	async openPublishDialog(item: ItemVO) {
		this.dialog.open(PublishComponent, {
			data: { item },
			height: 'auto',
			panelClass: 'dialog',
			width: '400px',
		});
	}

	private async fetchShareLinkFromResponse(
		response: ShareResponse,
	): Promise<ShareLink | undefined> {
		if (response.getShareByUrlVO()) {
			const shareResponse = await this.shareApi.getShareLinksById([
				response.getShareByUrlVO().shareby_urlId,
			]);
			return shareResponse[0];
		}
		return undefined;
	}
	private async getShareLinkByItemId(
		item: ItemVO,
	): Promise<ShareLink | undefined> {
		let shareResponse: ShareLink[] | undefined;

		if (item.isRecord) {
			shareResponse = await this.api.record.getRecordShareLink(
				item as RecordVO,
			);
		} else if (item.isFolder) {
			shareResponse = await this.api.folder.getFolderShareLink(
				item as FolderVO,
			);
		}

		return shareResponse?.[0];
	}

	async openTagsDialog(item: ItemVO, type: string) {
		this.dialog.open(EditTagsComponent, {
			data: { item, type },
			height: 'auto',
			panelClass: 'dialog',
		});
	}

	async openLocationDialog(item: ItemVO) {
		if (!this.feature.isEnabled('uncertain-locations')) {
			this.dialog.open(LocationPickerComponent, {
				data: { item },
				panelClass: 'dialog',
				height: 'auto',
			});
			return;
		}
		const dialogRef = this.dialog.open<
			UncertainLocationPickerComponent,
			UncertainLocationResult,
			UncertainLocationPickerData
		>(UncertainLocationPickerComponent, {
			data: { item },
			panelClass: 'dialog',
			height: 'auto',
		});
		const result = await firstValueFrom(dialogRef.closed);
		if (result) {
			await this.saveItemLocation(
				item,
				buildPlaceLocationInput(result.location, result.qualifiers),
			);
		}
	}

	public async openCoordinateDialog(item: ItemVO): Promise<void> {
		const dialogRef = this.dialog.open<
			CoordinatePickerComponent,
			CoordinatePickerResult,
			CoordinatePickerData
		>(CoordinatePickerComponent, {
			data: { location: item.LocnVO },
			panelClass: 'dialog',
			height: 'auto',
		});
		const result = await firstValueFrom(dialogRef.closed);
		if (result) {
			await this.saveItemCoordinates(
				item,
				coordinatesFromLocation(result.location),
			);
		}
	}

	public async saveItemCoordinates(
		item: ItemVO,
		coordinates: Coordinates | null,
	): Promise<boolean> {
		return await this.saveItemLocation(
			item,
			buildCoordinatesLocationInput(coordinates),
		);
	}

	public async saveGooglePlace(
		item: ItemVO,
		placeId: string,
	): Promise<Coordinates | null> {
		let placeDetails: PlaceDetails;
		try {
			placeDetails = await this.googlePlaces.getPlaceDetails(placeId);
		} catch {
			this.showLocationSaveError();
			return null;
		}
		const qualifiersOnceThePlaceIsKnown = {
			...locationQualifiersFromPrecision(item.LocnVO?.locationPrecision),
			unknown: false,
		};
		const isPlaceSaved = await this.saveItemLocation(
			item,
			buildPlaceLocationInput(
				placeDetails.placeAndAddress,
				qualifiersOnceThePlaceIsKnown,
			),
		);
		const isMissingCoordinates = coordinatesFromLocation(item.LocnVO) === null;
		return isPlaceSaved && isMissingCoordinates
			? placeDetails.coordinates
			: null;
	}

	private async saveItemLocation(
		item: ItemVO,
		location: StelaLocationInput,
	): Promise<boolean> {
		try {
			const savedLocation =
				item instanceof RecordVO
					? await this.api.record.updateStelaRecordLocation(item, location)
					: await this.api.folder.updateStelaFolderLocation(item, location);
			item.update({
				LocnVO: savedLocation,
				locnId: savedLocation?.locnId ?? null,
			});
			return true;
		} catch {
			this.showLocationSaveError();
			return false;
		}
	}

	private showLocationSaveError(): void {
		this.message.showError({
			message: 'There was a problem saving the location.',
		});
	}

	public async openFolderPicker(
		items: ItemVO[],
		operation: FolderPickerOperations,
	): Promise<void> {
		const {
			promise: pickerPromise,
			resolve: pickerResolve,
			reject: pickerReject,
		} = Promise.withResolvers();
		const rootFolder = this.accountService.getRootFolder();

		const filterFolderLinkIds = [];

		for (const item of items) {
			if (item.isFolder) {
				filterFolderLinkIds.push(item.folder_linkId);
			}
		}

		return await new Promise<void>((resolve) => {
			this.folderPicker
				.chooseFolder(rootFolder, operation, pickerPromise, filterFolderLinkIds)
				.then(async (destination: FolderVO) => {
					switch (operation) {
						case FolderPickerOperations.Copy:
							return await this.copyItems(items, destination);
						case FolderPickerOperations.Move:
							return await this.moveItems(items, destination);
					}
				})
				.then(() => {
					setTimeout(() => {
						pickerResolve(undefined);
						const msg = `${items.length} item(s) ${
							operation === FolderPickerOperations.Copy ? 'copied' : 'moved'
						} successfully.`;
						this.message.showMessage({ message: msg, style: 'success' });
						resolve();
					}, 500);
				})
				.catch((response: FolderResponse | RecordResponse) => {
					pickerReject();
					this.message.showError({
						message: response.getMessage(),
						translate: true,
					});
				});
		});
	}

	private async updateRecords(
		records: RecordVO[],
		recordKey?: (keyof ItemVO)[],
	): Promise<RecordVO[] | void> {
		if (!records.length) {
			return;
		}

		// the get archive method returns a cached version of the archive,
		// so we do not need to worry about any extra call
		const archiveId = this.accountService.getArchive().archiveId;

		const promises: Array<Promise<unknown[] | RecordResponse[]>> =
			recordKey?.length
				? recordKey.map(async (key) =>
						key === 'displayTime'
							? await Promise.all(
									records.map(
										async (record) =>
											await this.api.record.updateStelaRecord(record),
									),
								)
							: await this.api.record.update(records, archiveId),
					)
				: [this.api.record.update(records, archiveId)];

		await Promise.all(promises);
		return (await this.api.record.get(records)).getRecordVOs();
	}

	private async updateFolders(
		folders: FolderVO[],
		folderKeys?: (keyof ItemVO)[],
	): Promise<FolderResponse | void> {
		if (!folders.length) {
			return;
		}

		const promises: Array<Promise<FolderResponse | FolderResponse[]>> =
			folderKeys?.length
				? folderKeys.map(async (key) =>
						key === 'displayTime'
							? await Promise.all(
									folders.map(
										async (folder) =>
											await this.api.folder.updateStelaFolder(folder),
									),
								)
							: await this.api.folder.update(folders, [key]),
					)
				: [this.api.folder.update(folders)];

		await Promise.all(promises);

		return await this.api.folder.getStelaFolderVOs(folders);
	}
}
