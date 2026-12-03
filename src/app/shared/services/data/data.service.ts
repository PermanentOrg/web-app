import { Injectable, EventEmitter } from '@angular/core';
import { remove, findIndex, noop } from 'lodash';

import { ApiService } from '@shared/services/api/api.service';
import {
	FolderVO,
	RecordVO,
	ItemVO,
	FolderVOData,
	RecordVOData,
} from '@root/app/models';
import { DataStatus } from '@models/data-status.enum';
import { GetThumbnail, isThumbnailStillExpected } from '@models/get-thumbnail';
import {
	RecordPreviewState,
	getRecordPreviewState,
} from '@models/record-preview-state';
import {
	GetOriginalFile,
	getFirstRetrievableFile,
} from '@models/get-access-file';
import {
	FolderResponse,
	RecordResponse,
} from '@shared/services/api/index.repo';
import { Subject, BehaviorSubject, Observable } from 'rxjs';
import debug from 'debug';
import { debugSubscribable } from '@shared/utilities/debug';
import { TagsService } from '@core/services/tags/tags.service';
import { SortType } from '@models/vo-types';
import { sortChildItems } from '@shared/utilities/sort-child-items';
import { toFolderLinkId } from '@shared/services/api/folder.repo';

const THUMBNAIL_REFRESH_INTERVAL = 3000;

// Identifiers reach us as numbers from the PHP API and as strings from stela, and
// a single item can carry both over its lifetime: a folder created through the
// PHP API has a numeric parentFolderId until a stela fetch overwrites it with a
// string.
// Compare them as strings so the source of the id does not change the answer.
// Null and undefined never match, including each other.
type ItemId = string | number | null | undefined;

const isSameId = (a: ItemId, b: ItemId): boolean => {
	if (a === null || a === undefined || b === null || b === undefined) {
		return false;
	}

	return String(a) === String(b);
};

const indexItemsById = <T>(
	items: T[] = [],
	getId: (item: T) => ItemId,
): Map<string, T> => {
	const itemsById = new Map<string, T>();

	items.forEach((item) => {
		const id = getId(item);
		if (id !== null && id !== undefined) {
			itemsById.set(String(id), item);
		}
	});

	return itemsById;
};

export type SelectedItemsSet = Set<ItemVO>;

export interface SelectKeyEvent {
	type: 'key';
	key?: 'up' | 'down' | 'a';
	modifierKey?: 'ctrl' | 'shift';
}

export interface SelectClickEvent {
	type: 'click';
	item: RecordVO | FolderVO;
	modifierKey?: 'ctrl' | 'shift';
}

export type SelectEvent = SelectClickEvent | SelectKeyEvent;

@Injectable()
export class DataService {
	public currentFolder: FolderVO;
	public currentFolderChange: EventEmitter<FolderVO> =
		new EventEmitter<FolderVO>();

	public showBreadcrumbs = true;
	public showPublicArchiveDescription = true;
	public publicCta: 'timeline';

	public folderUpdate: EventEmitter<FolderVO> = new EventEmitter<FolderVO>();

	public multiSelectEnabled = false;
	public multiSelectChange: EventEmitter<boolean> = new EventEmitter<boolean>();

	private byFolderLinkId: { [key: number]: ItemVO } = {};
	private byArchiveNbr: { [key: string]: ItemVO } = {};
	private thumbRefreshQueue: Array<ItemVO> = [];
	private thumbRefreshTimeout;

	private _ephemeralFolder: FolderVO;

	private _breadcrumbFolders: Array<FolderVO> = [];

	public multiclickItems: Map<number, ItemVO> = new Map();

	private selectedItems: SelectedItemsSet = new Set();
	private selectedItemsSubject: BehaviorSubject<SelectedItemsSet> =
		new BehaviorSubject(this.selectedItems);
	private lastManualclickItem: ItemVO;
	private lastArrowclickItem: ItemVO;

	private showItemSubject = new Subject<ItemVO>();
	private itemToShowAfterNavigate: ItemVO;

	private currentHiddenItems: ItemVO[] = [];

	private unsharedItemSubject = new Subject<ItemVO>();

	// Emits the item whose thumbnail URLs were just written by a lean fetch.
	// Subscribers match on object identity: this service mutates the very same
	// ItemVO instances its consumers render, so the emitted reference is the only
	// unambiguous way to tell which consumer the update belongs to. Matching on
	// folder_linkId would not be, since that id arrives as a number from stela
	// and as a string from some PHP responses.
	private thumbnailUpdatedSubject = new Subject<ItemVO>();

	private eventSubject: Subject<boolean> = new Subject<boolean>();
	public events: Observable<boolean> = this.eventSubject.asObservable();

	private debug = debug('service:dataService');

	constructor(
		private api: ApiService,
		private tags: TagsService,
	) {
		debugSubscribable(
			'currentFolderChange',
			this.debug,
			this.currentFolderChange,
		);
		debugSubscribable('folderUpdate', this.debug, this.folderUpdate);
		debugSubscribable('selectedItems', this.debug, this.selectedItems$());
		debugSubscribable('showItem', this.debug, this.itemToShow$());
	}

	public registerItem(item: ItemVO) {
		this.byFolderLinkId[item.folder_linkId] = item;
		if (item.archiveNbr) {
			this.byArchiveNbr[item.archiveNbr] = item;
		}
	}

	public unregisterItem(item: ItemVO) {
		delete this.byFolderLinkId[item.folder_linkId];
		if (item.archiveNbr) {
			delete this.byArchiveNbr[item.archiveNbr];
		}
	}

	public pushBreadcrumbFolder(folder: FolderVO) {
		this._breadcrumbFolders.push(folder);
	}

	public cutBreadcrumbRoute(folder: FolderVO) {
		const folderIndex = this._breadcrumbFolders.findIndex(
			(currentFolder) => currentFolder.folderId === folder.folderId,
		);
		const foldersLength = this._breadcrumbFolders.length;
		this._breadcrumbFolders.splice(folderIndex + 1, foldersLength);
	}

	get breadcrumbFolders() {
		return this._breadcrumbFolders;
	}

	get ephemeralFolder() {
		return this._ephemeralFolder;
	}

	set ephemeralFolder(folder: FolderVO) {
		this._ephemeralFolder = folder;
	}

	public setCurrentFolder(folder?: FolderVO, isPage?: boolean) {
		if (folder === this.currentFolder) {
			return;
		}

		this.currentFolder = folder;
		this.currentFolderChange.emit(folder);

		this.currentHiddenItems = [];

		this.clearSelectedItems();

		clearTimeout(this.thumbRefreshTimeout);
		this.thumbRefreshQueue = [];

		if (this.currentFolder && !isPage) {
			this.thumbRefreshQueue = (this.currentFolder.ChildItemVOs ?? []).filter(
				(item) => this.needsThumbRefresh(item),
			);
			this.scheduleMissingThumbsCheck();
		}
	}

	private needsThumbRefresh(item: ItemVO): boolean {
		if (
			item.isFolder ||
			!isSameId(item.parentFolderId, this.currentFolder.folderId)
		) {
			return false;
		}

		const record = item as RecordVO;
		const isThumbnailBeingPrepared =
			!GetThumbnail(record) && isThumbnailStillExpected(record);
		const isPreviewBeingPrepared =
			getRecordPreviewState(record) === RecordPreviewState.Preparing;

		return isThumbnailBeingPrepared || isPreviewBeingPrepared;
	}

	public hideItemsInCurrentFolder(items: Array<ItemVO> = []) {
		this.currentHiddenItems = this.currentHiddenItems.concat(items);
		this.debug('hideItemsInCurrentFolder %d requested', items.length);
		const itemsInFolder = this.currentHiddenItems.filter(
			(i) => i.parentFolder_linkId === this.currentFolder.folder_linkId,
		);

		if (!itemsInFolder.length) {
			this.debug(
				'hideItemsInCurrentFolder no items match current folder',
				this.currentHiddenItems.length,
			);
			return;
		}

		const hiddenFolderLinkIds = new Set<number>();
		for (const item of itemsInFolder) {
			hiddenFolderLinkIds.add(item.folder_linkId);
			this.selectedItems.delete(item);
		}

		this.selectedItemsSubject.next(this.selectedItems);

		remove(this.currentFolder.ChildItemVOs, (x) =>
			hiddenFolderLinkIds.has(x.folder_linkId),
		);
		this.debug('hideItemsInCurrentFolder %d removed', itemsInFolder.length);
	}

	public async fetchLeanItems(
		items: Array<ItemVO>,
		currentFolder?: FolderVO,
	): Promise<number> {
		this.debug('fetchLeanItems %d items requested', items.length);

		// Keyed by folder_linkId rather than by position: getWithChildren returns
		// every child of the folder, not just the ones we asked about, so the
		// response order tells us nothing about which resolver belongs to which
		// item. Keys are stringified because folder_linkId reaches us as a number
		// from stela and as a string from some PHP responses. The item reference is
		// held here rather than looked up in byFolderLinkId on settle, so that an
		// item whose row was destroyed (and therefore unregistered) mid-request
		// still gets its isFetching flag cleared.
		const itemResolvers = new Map<
			string,
			{
				item: ItemVO;
				resolve: (value: boolean) => void;
				reject: () => void;
			}
		>();
		let handleItemRegistration = false;

		if (currentFolder) {
			handleItemRegistration = true;
			items.forEach((item) => {
				this.registerItem(item);
			});
		} else {
			currentFolder = this.currentFolder;
		}
		const folder = new FolderVO({
			folderId: currentFolder.folderId,
			archiveNbr: currentFolder.archiveNbr,
			folder_linkId: currentFolder.folder_linkId,
			ChildItemVOs: items
				.filter((item) => {
					if (item.isFetching) {
						return false;
					}

					item.isFetching = true;
					item.fetched = new Promise<boolean>((resolve, reject) => {
						itemResolvers.set(String(item.folder_linkId), {
							item,
							resolve,
							reject,
						});
					});
					// Not every caller awaits `fetched`, and the thumbnail refresh poll
					// never does. Swallow the unawaited case so settling a missing item
					// does not surface as an unhandled promise rejection. Callers that
					// do chain onto `fetched` still see the rejection.
					item.fetched.catch(noop);
					return true;
				})
				.map((item) => ({
					folder_linkId: item.folder_linkId,
				})),
		});

		if (!folder.ChildItemVOs.length) {
			this.debug('fetchLeanItems all items already fetching');
			return await Promise.resolve(0);
		}

		return await this.api.folder
			.getWithChildren([folder])
			.then((response: FolderResponse) => {
				if (!response.isSuccessful) {
					throw response;
				}

				const fetchedFolder = response.getFolderVO();
				return fetchedFolder.ChildItemVOs;
			})
			.then(async (leanItems) => {
				leanItems.forEach((leanItem) => {
					const item = this.byFolderLinkId[leanItem.folder_linkId];
					if (item) {
						this.byArchiveNbr[leanItem.archiveNbr] = item;
						(item as FolderVO).update(leanItem);

						item.dataStatus = DataStatus.Lean;
						item.isFetching = false;

						const resolver = itemResolvers.get(String(leanItem.folder_linkId));
						if (resolver) {
							itemResolvers.delete(String(leanItem.folder_linkId));
							resolver.resolve(true);
						}
						item.fetched = null;

						if (GetThumbnail(item)) {
							this.thumbnailUpdatedSubject.next(item);
						}

						if (this.needsThumbRefresh(item)) {
							this.debug('thumbRefreshQueue push %s', item.archiveNbr);
							this.thumbRefreshQueue.push(item);
						}
					}
				});

				// Anything we asked for but did not get back still has to be settled.
				// A stuck isFetching flag excludes an item from every future
				// fetchLeanItems call, so it would never refresh again.
				this.settleUnresolvedItems(itemResolvers);

				if (handleItemRegistration) {
					items.forEach((item) => {
						this.unregisterItem(item);
					});
				}

				this.debug('fetchLeanItems %d items fetched', leanItems.length);

				return await Promise.resolve(leanItems.length);
			})
			.catch(() => {
				this.settleUnresolvedItems(itemResolvers);
				return 0;
			});
	}

	private settleUnresolvedItems(
		itemResolvers: Map<
			string,
			{
				item: ItemVO;
				resolve: (value: boolean) => void;
				reject: () => void;
			}
		>,
	) {
		for (const { item, reject } of itemResolvers.values()) {
			item.isFetching = false;
			item.fetched = null;
			reject();
		}

		itemResolvers.clear();
	}

	public async fetchFullItems(items: Array<ItemVO>, withChildren?: boolean) {
		this.debug('fetchFullItems %d items requested', items.length);

		const itemResolves = [];
		const itemRejects = [];

		const records: Array<any | RecordVO> = [];
		const folders: Array<any | FolderVO> = [];

		items.forEach((item) => {
			item.isFetching = true;
			item.fetched = new Promise((resolve, reject) => {
				itemResolves.push(resolve);
				itemRejects.push(reject);
			});
			item.fetched.catch(noop);

			if (item.isRecord) {
				records.push(item);
			} else {
				folders.push(item);
			}
		});

		const promises: Promise<any>[] = [];

		promises.push(
			records.length ? this.api.record.get(records) : Promise.resolve(),
		);

		if (withChildren) {
			promises.push(
				folders.length
					? this.api.folder.getWithChildren(folders)
					: Promise.resolve(),
			);
		} else {
			promises.push(
				folders.length
					? this.api.folder.getStelaFolderVOs(folders)
					: Promise.resolve(),
			);
		}
		return await Promise.all(promises)
			.then(async (results) => {
				const recordResponse: RecordResponse = results[0];
				const folderResponse: FolderResponse = results[1];

				let fullRecords: Array<any | RecordVO>;
				let fullFolders: Array<any | FolderVO>;

				if (recordResponse) {
					fullRecords = recordResponse.getRecordVOs();
				}

				if (folderResponse) {
					fullFolders = folderResponse.getFolderVOs();
				}

				const fullRecordsById = indexItemsById(
					fullRecords,
					(fullRecord) => fullRecord.recordId,
				);
				const fullFoldersById = indexItemsById(
					fullFolders,
					(fullFolder) => fullFolder.folderId,
				);

				records.forEach((record: RecordVO) => {
					const fullRecord = fullRecordsById.get(String(record.recordId));
					if (!fullRecord) {
						return;
					}

					record.update(fullRecord);
					record.dataStatus = DataStatus.Full;
					this.tags.checkTagsOnItem(record);
				});

				folders.forEach((folder: FolderVO) => {
					const fullFolder = fullFoldersById.get(String(folder.folderId));
					if (!fullFolder) {
						return;
					}

					folder.update(
						fullFolder as FolderVOData,
						folder === this.currentFolder,
					);
					folder.dataStatus = DataStatus.Full;
					this.tags.checkTagsOnItem(folder);
				});

				itemResolves.forEach((resolve, index) => {
					items[index].isFetching = false;
					items[index].fetched = null;
					this.byArchiveNbr[items[index].archiveNbr] = items[index];
					resolve();
				});

				this.debug('fetchFullItems %d items fetched', items.length);

				return await Promise.resolve(true);
			})
			.catch(() => {
				itemRejects.forEach((reject, index) => {
					items[index].isFetching = false;
					items[index].fetched = null;
					reject();
				});
			});
	}

	public async refreshCurrentFolder(): Promise<void> {
		this.debug('refreshCurrentFolder');

		const response = await this.api.folder.getWithChildrenByIdentifier(
			this.currentFolder,
		);
		this.debug('refreshCurrentFolder data fetched');

		if (!response.isSuccessful) {
			throw response;
		}

		const updatedFolder = response.getFolderVO(true);
		this.updateChildItems(this.currentFolder, updatedFolder);
		this.reapplyUnsavedSort(updatedFolder.sort);
		this.hideItemsInCurrentFolder();
		this.debug('refreshCurrentFolder done');
		this.folderUpdate.emit(this.currentFolder);
		this.currentHiddenItems = [];
	}

	public sortCurrentFolder(sort: SortType): void {
		this.debug('sortCurrentFolder %s', sort);

		this.currentFolder.update({ sort });
		this.currentFolder.ChildItemVOs = sortChildItems(
			this.currentFolder.ChildItemVOs,
			sort,
		);
		this.folderUpdate.emit(this.currentFolder);
	}

	// Stela orders children by the sort saved on the folder, while a sort picked in
	// the list header lives only on the current folder until it is saved. Without
	// this, every refresh would snap a previewed sort back to the saved order.
	private reapplyUnsavedSort(savedSort: SortType | undefined): void {
		const previewedSort = this.currentFolder.sort;
		if (!previewedSort || previewedSort === savedSort) {
			return;
		}

		this.currentFolder.ChildItemVOs = sortChildItems(
			this.currentFolder.ChildItemVOs,
			previewedSort,
		);
	}

	public updateChildItems(folder1: FolderVO, folder2: FolderVO): void {
		this.debug('updateChildItems');

		if (!folder2.ChildItemVOs || !folder2.ChildItemVOs.length) {
			folder1.ChildItemVOs = folder2.ChildItemVOs;
			this.debug('updateChildItems done no child items');
			return;
		}

		const original = folder1.ChildItemVOs as ItemVO[];
		const updated = folder2.ChildItemVOs as ItemVO[];

		// A child without a usable link id cannot be matched across refreshes, so
		// it is taken from the server as is instead of being merged.
		const updatedItemsByLinkId = new Map<number, ItemVO>();
		const originalItemsByLinkId = new Map<number, ItemVO>();

		for (const item of updated) {
			const linkId = toFolderLinkId(item.folder_linkId);
			if (linkId !== undefined) {
				updatedItemsByLinkId.set(linkId, item);
			}
		}

		for (const item of original) {
			const linkId = toFolderLinkId(item.folder_linkId);
			const updatedItem =
				linkId === undefined ? undefined : updatedItemsByLinkId.get(linkId);

			if (updatedItem) {
				originalItemsByLinkId.set(linkId, item);
				const dataToUpdate: FolderVOData | RecordVOData = {
					updatedDT: updatedItem.updatedDT,
				};
				item.update(dataToUpdate);
			} else if (this.selectedItems.has(item)) {
				this.selectedItems.delete(item);
				this.selectedItemsSubject.next(this.selectedItems);
			}
		}

		folder1.ChildItemVOs = updated.map((updatedItem) => {
			const linkId = toFolderLinkId(updatedItem.folder_linkId);
			if (linkId === undefined) {
				return updatedItem;
			}

			const existingItem = originalItemsByLinkId.get(linkId);
			if (existingItem) {
				return existingItem;
			}

			updatedItem.isNewlyCreated = true;
			return updatedItem;
		});

		this.debug('updateChildItems done %d items', folder1.ChildItemVOs.length);
	}

	public checkMissingThumbs() {
		if (!this.currentFolder) {
			return;
		}

		if (this.thumbRefreshQueue.length) {
			const itemsToCheck = this.thumbRefreshQueue;
			this.thumbRefreshQueue = [];
			this.debug('checkMissingThumbs %d items', itemsToCheck.length);
			this.fetchLeanItems(itemsToCheck).then(() => {
				this.scheduleMissingThumbsCheck();
			});
		} else {
			return this.scheduleMissingThumbsCheck();
		}
	}

	public scheduleMissingThumbsCheck() {
		this.thumbRefreshTimeout = setTimeout(() => {
			this.checkMissingThumbs();
		}, THUMBNAIL_REFRESH_INTERVAL);
	}

	public getItemByArchiveNbr(archiveNbr: string): RecordVO | FolderVO {
		return this.byArchiveNbr[archiveNbr];
	}

	public getItemByFolderLinkId(folderLinkId: number): RecordVO | FolderVO {
		return this.byFolderLinkId[folderLinkId];
	}

	public getItemsByFolderLinkIds(
		folderLinkIds: (number | string)[],
	): Array<RecordVO | FolderVO> {
		return folderLinkIds.map((id) => this.getItemByFolderLinkId(Number(id)));
	}

	public async downloadFile(item: RecordVO, type?: string): Promise<any> {
		if (item.FileVOs && item.FileVOs.length) {
			downloadFile(item, type);
			return await Promise.resolve();
		} else {
			return await this.fetchFullItems([item]).then(() => {
				downloadFile(item, type);
			});
		}

		function downloadFile(fileItem: any, type?: string) {
			const fileVO = getFile(fileItem, type) as any;
			const link = document.createElement('a');
			link.href = fileVO.downloadURL;
			link.click();
		}

		function getFile(fileItem: RecordVO, type?: string) {
			if (type) {
				return getFirstRetrievableFile(
					fileItem.FileVOs.filter((file) => file.type === type),
				);
			}

			return GetOriginalFile(fileItem);
		}
	}

	public async createZipForDownload(items: ItemVO[]): Promise<any> {
		return await this.api.folder.createZip(items);
	}

	public selectedItems$() {
		return this.selectedItemsSubject.asObservable();
	}

	public getSelectedItems() {
		return this.selectedItemsSubject.value;
	}

	public onSelectEvent(selectEvent: SelectEvent) {
		switch (selectEvent.type) {
			case 'click':
				switch (selectEvent.modifierKey) {
					case 'ctrl':
						this.clickItemSingle(selectEvent.item, false);
						break;
					case 'shift':
						this.clickItemsBetweenItems(
							this.lastManualclickItem,
							selectEvent.item,
						);
						break;
					default:
						this.clickItemSingle(selectEvent.item);
				}
				break;
			case 'key':
				switch (selectEvent.key) {
					case 'up':
					case 'down': {
						const items = this.currentFolder.ChildItemVOs;
						const index = this.lastManualclickItem
							? findIndex(items, this.lastManualclickItem)
							: 0;
						if (selectEvent.modifierKey) {
							if (!this.lastArrowclickItem) {
								this.lastArrowclickItem = this.lastManualclickItem;
							}
							const indexEnd = this.lastArrowclickItem
								? findIndex(items, this.lastArrowclickItem)
								: 0;
							let newIndex = indexEnd + (selectEvent.key === 'up' ? -1 : 1);
							newIndex = Math.max(0, newIndex);
							newIndex = Math.min(items.length - 1, newIndex);
							const newItem = items[newIndex];
							this.clickItemsBetweenIndicies(index, newIndex);
							this.lastArrowclickItem = newItem;
						} else {
							let newIndex = index + (selectEvent.key === 'up' ? -1 : 1);
							newIndex = Math.max(0, newIndex);
							newIndex = Math.min(items.length - 1, newIndex);
							const newItem = items[newIndex];
							if (newItem !== this.lastManualclickItem) {
								this.clickItemSingle(newItem);
							}
						}
						break;
					}
					case 'a':
						this.clickItemsBetweenIndicies(
							0,
							this.currentFolder.ChildItemVOs.length - 1,
						);
						break;
				}
				break;
		}
	}

	clearSelectedItems() {
		this.selectedItems.clear();
		this.selectedItemsSubject.next(this.selectedItems);
	}

	clickItemSingle(item: ItemVO, replace = true) {
		if (this.selectedItems.has(item)) {
			if (this.selectedItems.size > 1 && replace) {
				this.selectedItems.clear();
				this.selectedItems.add(item);
			} else if (replace) {
				this.selectedItems.clear();
			} else {
				this.selectedItems.delete(item);
			}
		} else {
			if (replace) {
				this.selectedItems.clear();
				this.lastArrowclickItem = item;
				this.lastManualclickItem = item;
			}
			this.selectedItems.add(item);
		}

		this.selectedItemsSubject.next(this.selectedItems);
	}

	async fetchSelectedItems() {
		return await this.fetchFullItems(Array.from(this.selectedItems.keys()));
	}

	clickItemsBetweenIndicies(item1Index: number, item2Index: number) {
		const items = this.currentFolder.ChildItemVOs;

		this.selectedItems.clear();

		let current = Math.min(item1Index, item2Index);
		const end = Math.max(item1Index, item2Index);

		while (current <= end) {
			this.selectedItems.add(items[current]);
			current += 1;
		}

		this.selectedItemsSubject.next(this.selectedItems);
	}

	clickItemsBetweenItems(item1: ItemVO, item2: ItemVO) {
		const items = this.currentFolder.ChildItemVOs;
		const item1Index = item1 ? findIndex(items, item1) : 0;
		const item2Index = findIndex(items, item2);

		this.clickItemsBetweenIndicies(item1Index, item2Index);
	}

	public setMultiSelect(enabled: boolean) {
		this.multiSelectEnabled = enabled;
		this.multiSelectChange.emit(enabled);

		if (!this.multiSelectEnabled) {
			setTimeout(() => {
				this.multiclickItems.clear();
			}, 500);
		}
	}

	public setItemMultiSelectStatus(item: ItemVO, selected: boolean) {
		if (selected) {
			this.multiclickItems.set(item.folder_linkId, item);
		} else {
			this.multiclickItems.delete(item.folder_linkId);
		}
	}

	public showItem(item: ItemVO, select = false) {
		this.showItemSubject.next(item);
		if (select) {
			this.clearSelectedItems();
			this.clickItemSingle(this.byFolderLinkId[item.folder_linkId], true);
			this.debug('selected item %o', item);
		}
	}

	public itemToShow$() {
		return this.showItemSubject.asObservable();
	}

	public unsharedItem$() {
		return this.unsharedItemSubject.asObservable();
	}

	public thumbnailUpdated$(): Observable<ItemVO> {
		return this.thumbnailUpdatedSubject.asObservable();
	}

	public itemUnshared(item: ItemVO) {
		this.clearSelectedItems();
		this.unsharedItemSubject.next(item);
	}

	public showItemAfterNavigate(item: ItemVO) {
		this.debug('got item to show after navigate %o', item);
		this.itemToShowAfterNavigate = item;
	}

	public getItemToShowAfterNavigate() {
		const item = this.itemToShowAfterNavigate;
		this.itemToShowAfterNavigate = null;
		return item;
	}

	public beginPreparingForNavigate() {
		this.eventSubject.next(true);
	}

	public getThumbRefreshQueue(): Array<ItemVO> {
		return this.thumbRefreshQueue;
	}
}
