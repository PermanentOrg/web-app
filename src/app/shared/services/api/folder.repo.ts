import {
	FolderVO,
	FolderVOData,
	ItemVO,
	LocnVOData,
	RecordVO,
} from '@root/app/models';
import { BaseResponse, BaseRepo } from '@shared/services/api/base';
import { firstValueFrom } from 'rxjs';
import { DataStatus } from '@models/data-status.enum';
import {
	getOptionalAccessRoleField,
	type ArchiveMembershipRoleType,
} from '@models/access-role';
import { ShareLink } from '@root/app/share-links/models/share-link';
import {
	convertStelaLocationToLocnVOData,
	convertStelaRecordToRecordVO,
	convertStelaSharetoShareVO,
	convertStelaTagToTagVO,
	buildTimezonePatch,
	StelaLocation,
	type StelaLocationInput,
	StelaShare,
	StelaTag,
	type StelaRecord,
} from './record.repo';

const MIN_WHITELIST: (keyof FolderVO)[] = [
	'folderId',
	'archiveNbr',
	'folder_linkId',
];
const DEFAULT_WHITELIST: (keyof FolderVO)[] = [
	...MIN_WHITELIST,
	'displayName',
	'description',
	'displayDT',
	'displayEndDT',
	'view',
];

// This is hard coded for now as we transition away from the PHP backend.
// In future we hope to remove the need for time zone objects entirely.
export const CENTRAL_TIMEZONE_VO = {
	timeZoneId: 88,
	displayName: 'Central Time',
	timeZonePlace: 'America/Chicago',
	stdName: 'Central Standard Time',
	stdAbbrev: 'CST',
	stdOffset: '-06:00',
	dstName: 'Central Daylight Time',
	dstAbbrev: 'CDT',
	dstOffset: '-05:00',
};

interface StelaFolder {
	folderId: string;
	size: number;
	location: StelaLocation;
	parentFolder: {
		id: string;
	};
	shares: Array<StelaShare>;
	tags: Array<StelaTag>;
	archive: {
		id: string;
		name: string;
	};
	archiveNumber?: string;
	// Stela sends link ids as strings, but not every folder payload carries one,
	// and some endpoints already send them as numbers.
	folderLinkId?: string | number;
	createdAt: string;
	updatedAt: string;
	description: string;
	displayTimestamp: string;
	displayEndTimestamp: string;
	displayTime?: string;
	displayName: string;
	downloadName: string;
	imageRatio: number;
	paths: {
		names: string[];
		folderLinkIds: string[];
		archiveNumbers: Array<string | null>;
	};
	accessRole?: ArchiveMembershipRoleType;
	publicAt: string;
	sort: string;
	thumbnailUrls?: {
		'200'?: string;
		'256'?: string;
		'500'?: string;
		'1000'?: string;
		'2000'?: string;
	};
	type: string;
	status: string;
	view: string;
	children?: StelaFolderChild[];
}

interface PagedStelaResponse<T> {
	items: Array<T>;
}

type StelaFolderChild = StelaFolder | StelaRecord;

const isStelaRecord = (child: StelaFolderChild): child is StelaRecord =>
	child && 'recordId' in child;

export const toFolderLinkId = (
	folderLinkId: string | number | null | undefined,
): number | undefined => {
	if (typeof folderLinkId === 'number') {
		return Number.isFinite(folderLinkId) ? folderLinkId : undefined;
	}
	if (
		folderLinkId === null ||
		folderLinkId === undefined ||
		folderLinkId.trim() === ''
	) {
		return undefined;
	}
	const parsedFolderLinkId = Number(folderLinkId);
	return Number.isFinite(parsedFolderLinkId) ? parsedFolderLinkId : undefined;
};

interface FolderBreadcrumbPaths {
	pathAsText: string[];
	pathAsArchiveNbr: string[];
	pathAsFolder_linkId: number[];
}

// The breadcrumb components read the three path arrays positionally, so an
// ancestor without an archive number or a link id would build a URL nothing can
// navigate to. Dropping it from all three arrays keeps them aligned.
const convertStelaPathsToBreadcrumbPaths = (
	paths: StelaFolder['paths'] | undefined,
): FolderBreadcrumbPaths => {
	const breadcrumbPaths: FolderBreadcrumbPaths = {
		pathAsText: [],
		pathAsArchiveNbr: [],
		pathAsFolder_linkId: [],
	};

	(paths?.names ?? []).forEach((name, pathIndex) => {
		const archiveNbr = paths.archiveNumbers?.[pathIndex];
		const folderLinkId = toFolderLinkId(paths.folderLinkIds?.[pathIndex]);

		if (!archiveNbr || folderLinkId === undefined) {
			return;
		}

		breadcrumbPaths.pathAsText.push(name);
		breadcrumbPaths.pathAsArchiveNbr.push(archiveNbr);
		breadcrumbPaths.pathAsFolder_linkId.push(folderLinkId);
	});

	return breadcrumbPaths;
};

const convertStelaFolderToFolderVO = (stelaFolder: StelaFolder): FolderVO => {
	stelaFolder.children ??= [];
	// Stela's children endpoint already ranks folders and records together by the
	// parent folder's sort setting, so the incoming order is the order to render.
	// Splitting the children by kind and concatenating them would discard it.
	const childItemVOs: ItemVO[] = stelaFolder.children.map((child) =>
		isStelaRecord(child)
			? convertStelaRecordToRecordVO(child)
			: convertStelaFolderToFolderVO(child),
	);
	const childFolderVOs = childItemVOs.filter(
		(childItemVO): childItemVO is FolderVO => childItemVO instanceof FolderVO,
	);
	const childRecordVOs = childItemVOs.filter(
		(childItemVO): childItemVO is RecordVO => childItemVO instanceof RecordVO,
	);
	const { accessRole: stelaAccessRole, ...stelaFolderWithoutAccessRole } =
		stelaFolder;
	return new FolderVO({
		...stelaFolderWithoutAccessRole,
		folderId: stelaFolder.folderId,
		archiveId: stelaFolder.archive?.id,
		archiveNbr: stelaFolder.archiveNumber,
		// Stela returns link ids as strings, the same way it does for records.
		// The FolderVO field is a number and is compared with strict equality
		// (e.g. the folder picker's filterFolderLinkIds), so coerce it here.
		folder_linkId: toFolderLinkId(stelaFolder.folderLinkId),
		displayName: stelaFolder.displayName,
		displayDT: stelaFolder.displayTimestamp,
		displayEndDT: stelaFolder.displayEndTimestamp,
		displayTime: stelaFolder.displayTime,
		timezone: stelaFolder.location?.timezone ?? null,
		derivedDT: stelaFolder.displayTimestamp,
		derivedEndDT: stelaFolder.displayEndTimestamp,
		// Stela names these createdAt / updatedAt. Records already map them; folders
		// did not, so anything picking the most recently updated folder was comparing
		// undefined values.
		createdDT: stelaFolder.createdAt,
		updatedDT: stelaFolder.updatedAt,
		note: '',
		description: stelaFolder.description,
		sort: stelaFolder.sort,
		locnId: stelaFolder.location?.id,
		timeZoneId: 88, // Hard coded for now
		view: stelaFolder.view,
		imageRatio: stelaFolder.imageRatio,
		type: stelaFolder.type,
		...getOptionalAccessRoleField(stelaAccessRole),
		thumbStatus: stelaFolder.status,
		thumbURL200: stelaFolder.thumbnailUrls?.['200'],
		thumbURL500: stelaFolder.thumbnailUrls?.['500'],
		thumbURL1000: stelaFolder.thumbnailUrls?.['1000'],
		thumbURL2000: stelaFolder.thumbnailUrls?.['2000'],
		thumbDT: stelaFolder.displayTimestamp,
		thumbnail256: stelaFolder.thumbnailUrls?.['256'],
		thumbnail256CloudPath: stelaFolder.thumbnailUrls?.['256'],
		status: stelaFolder.status,
		publicDT: stelaFolder.publicAt,
		parentFolderId: stelaFolder.parentFolder?.id,
		...convertStelaPathsToBreadcrumbPaths(stelaFolder.paths),
		ParentFolderVOs: [new FolderVO({ folderId: stelaFolder.parentFolder?.id })],
		ChildFolderVOs: childFolderVOs,
		RecordVOs: childRecordVOs,
		LocnVO: convertStelaLocationToLocnVOData(stelaFolder.location),
		TimezoneVO: CENTRAL_TIMEZONE_VO,
		TagVOs: (stelaFolder.tags ?? []).map((stelaTag) =>
			convertStelaTagToTagVO(stelaTag, stelaFolder.archive?.id),
		),
		ChildItemVOs: childItemVOs,
		ShareVOs: (stelaFolder.shares ?? []).map(convertStelaSharetoShareVO),
		isFolder: true,
	});
};

export class FolderRepo extends BaseRepo {
	public async getRoot(): Promise<FolderResponse> {
		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/getRoot',
			[],
			{
				ResponseClass: FolderResponse,
			},
		);
	}

	public async get(folderVOs: FolderVO[]): Promise<FolderResponse> {
		const data = folderVOs.map((folderVO) => ({
			FolderVO: {
				archiveNbr: folderVO.archiveNbr,
				folder_linkId: folderVO.folder_linkId,
				folderId: folderVO.folderId,
			},
		}));

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/get',
			data,
			{
				ResponseClass: FolderResponse,
			},
		);
	}

	public async getStelaFolderVOs(
		folderVOs: FolderVO[],
		shareToken: string = null,
	): Promise<FolderResponse> {
		const stelaFolders = await this.getStelaFolders(folderVOs, shareToken);

		// Wrap the Stela API response into the legacy FolderResponse format
		// so that callers (e.g. EditService, DataService) can consume it
		// through the same getFolderVOs() interface used by the old API.
		const results = stelaFolders.map((stelaFolder) => ({
			data: [
				{
					FolderVO: convertStelaFolderToFolderVO(stelaFolder),
				},
			],
		}));

		return new FolderResponse({
			Results: results,
		});
	}

	private async getStelaFolders(
		folderVOs: FolderVO[],
		shareToken: string = null,
	): Promise<StelaFolder[]> {
		const validFolderIds = folderVOs
			.map((currentFolder) => currentFolder.folderId)
			.filter((folderId) => folderId != null);
		if (!validFolderIds.length) {
			return [];
		}
		const queryData = {
			folderIds: validFolderIds,
		};
		let folderResponse: PagedStelaResponse<StelaFolder>;
		if (shareToken) {
			folderResponse = (
				await firstValueFrom(
					this.httpV2.get<PagedStelaResponse<StelaFolder>>(
						`v2/folder`,
						queryData,
						null,
						{
							authToken: false,
							shareToken,
						},
					),
				)
			)[0];
		}
		// we do not want to reveal the existence or non-existence of
		// matching items, unless the request is authenticated by auth token
		// a request authenticated by a share token will not get a 404 or 401,
		// it just responds with a 200 and an empty array and if we get an empty array,
		// we try as a fallback and see if maybe we can get the files as an authenticated user
		if (!folderResponse?.items?.[0]) {
			const response = await firstValueFrom(
				this.httpV2.get<PagedStelaResponse<StelaFolder>>(
					`v2/folder`,
					queryData,
				),
			);
			folderResponse = response[0];
		}
		return folderResponse?.items || [];
	}

	public async updateStelaFolder(folderVO: FolderVO): Promise<FolderResponse> {
		const payload = {
			displayTime: folderVO.displayTime,
			...buildTimezonePatch(folderVO.timezone),
		};

		const response = await firstValueFrom(
			this.httpV2.patch<StelaFolder>(`v2/folder/${folderVO.folderId}`, payload),
		);

		const stelaFolder = response[0];
		const updatedFolderVO = convertStelaFolderToFolderVO(stelaFolder);

		return new FolderResponse({
			Results: [[{ FolderVO: updatedFolderVO }]],
		});
	}

	public async updateStelaFolderLocation(
		folderVO: FolderVO,
		location: StelaLocationInput,
	): Promise<LocnVOData | null> {
		const [{ data: stelaFolder }] = await firstValueFrom(
			this.httpV2.patch<{ data: StelaFolder }>(
				`v2/folder/${folderVO.folderId}`,
				{ location },
			),
		);
		return convertStelaLocationToLocnVOData(stelaFolder.location);
	}

	private async getStelaFolderChildren(
		folderVO: FolderVO,
		shareToken: string = null,
	): Promise<StelaFolderChild[]> {
		const queryData = {
			pageSize: 99999999, // We want all results in one request
		};

		let childrenResponse: PagedStelaResponse<StelaFolderChild>;
		if (shareToken) {
			childrenResponse = (
				await firstValueFrom(
					this.httpV2.get<PagedStelaResponse<StelaFolderChild>>(
						`v2/folder/${folderVO.folderId}/children`,
						queryData,
						null,
						{
							authToken: false,
							shareToken,
						},
					),
				)
			)[0];
		}
		// we do not want to reveal the existence or non-existence of
		// matching items, unless the request is authenticated by auth token
		// a request authenticated by a share token will not get a 404 or 401,
		// it just responds with a 200 and an empty array and if we get an empty array,
		// we try as a fallback and see if maybe we can get the files as an authenticated user
		if (!childrenResponse?.items) {
			childrenResponse = (
				await firstValueFrom(
					this.httpV2.get<PagedStelaResponse<StelaFolderChild>>(
						`v2/folder/${folderVO.folderId}/children`,
						queryData,
					),
				)
			)[0];
		}

		return childrenResponse.items;
	}

	public async getFolderShareLink(folderVO: FolderVO): Promise<ShareLink[]> {
		const response = await firstValueFrom(
			this.httpV2.get<{ items: ShareLink[] }>(
				`v2/folder/${folderVO.folderId}/share_links`,
			),
		);
		return response[0].items;
	}

	public async getWithChildren(
		folderVOs: FolderVO[],
		shareToken: string = null,
	): Promise<FolderResponse> {
		// Stela has two separate endpoints -- one for loading the folder, one for loading the children.
		const requests = folderVOs.map(async (folderVO) => {
			const stelaFolders = await this.getStelaFolders([folderVO], shareToken);
			const stelaFolderChildren = await this.getStelaFolderChildren(
				folderVO,
				shareToken,
			);
			const stelaFolder = stelaFolders[0];
			if (!stelaFolder) {
				throw new Error('No folder returned from getStelaFolders');
			}
			return {
				...stelaFolder,
				children: stelaFolderChildren,
			};
		});

		const stelaFolders = (await Promise.all(requests)).flat();

		// We need the `Results` to look the way v1 results look, for now.
		const simulatedV1FolderResponseResults = stelaFolders.map(
			(stelaFolder) => ({
				data: [
					{
						FolderVO: convertStelaFolderToFolderVO(stelaFolder),
					},
				],
				message: ['Folder retrieved'],
				status: true,
				resultDT: new Date().toISOString(),
				createdDT: null,
				updatedDT: null,
			}),
		);

		const folderResponse = new FolderResponse({
			isSuccessful: true,
			isSystemUp: true,
			Results: simulatedV1FolderResponseResults,
		});
		return folderResponse;
	}

	/**
	 * Stela can only look a folder up by numeric folderId, but our routes and
	 * breadcrumbs address folders by archiveNbr + folder_linkId, so the id is
	 * resolved through the v1 endpoint first. Separate from getWithChildren
	 * because that v1 lookup needs an auth token a share-token visitor lacks.
	 */
	public async getWithChildrenByIdentifier(
		folderVO: FolderVO,
	): Promise<FolderResponse> {
		if (folderVO.folderId) {
			return await this.getWithChildren([folderVO]);
		}

		const identityResponse = await this.get([folderVO]);
		if (!identityResponse.isSuccessful) {
			throw identityResponse;
		}

		return await this.getWithChildren([identityResponse.getFolderVO()]);
	}

	public async post(folderVOs: FolderVO[]): Promise<FolderResponse> {
		const data = folderVOs.map((folderVO) => ({
			FolderVO: new FolderVO(folderVO),
		}));

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/post',
			data,
			{
				ResponseClass: FolderResponse,
			},
		);
	}

	public async update(
		folderVOs: FolderVO[],
		whitelist = DEFAULT_WHITELIST,
	): Promise<FolderResponse> {
		if (whitelist !== DEFAULT_WHITELIST) {
			whitelist = [...whitelist, ...MIN_WHITELIST];
		}

		const data = folderVOs.map((vo) => {
			const updateData: FolderVOData = {};
			for (const prop of whitelist) {
				if (vo[prop] !== undefined) {
					updateData[prop] = vo[prop];
				}
			}

			return {
				FolderVO: new FolderVO(updateData),
			};
		});

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/update',
			data,
			{ ResponseClass: FolderResponse },
		);
	}

	public async updateRoot(
		folderVOs: FolderVO[],
		whitelist = DEFAULT_WHITELIST,
	): Promise<FolderResponse> {
		if (whitelist !== DEFAULT_WHITELIST) {
			whitelist = [...whitelist, ...MIN_WHITELIST];
		}

		const data = folderVOs.map((vo) => {
			const updateData: FolderVOData = {};
			for (const prop of whitelist) {
				if (vo[prop] !== undefined) {
					updateData[prop] = vo[prop];
				}
			}

			return {
				FolderVO: new FolderVO(updateData),
			};
		});

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/updateRootColumns',
			data,
			{ ResponseClass: FolderResponse },
		);
	}

	public async delete(folderVOs: FolderVO[]): Promise<FolderResponse> {
		const data = folderVOs.map((folderVO) => ({
			FolderVO: new FolderVO(folderVO),
		}));

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/delete',
			data,
			{ ResponseClass: FolderResponse },
		);
	}

	public async move(
		folderVOs: FolderVO[],
		destination: FolderVO,
	): Promise<FolderResponse> {
		const data = folderVOs.map((folderVO) => ({
			FolderVO: new FolderVO(folderVO),
			FolderDestVO: {
				folder_linkId: destination.folder_linkId,
			},
		}));

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/move',
			data,
			{
				ResponseClass: FolderResponse,
				useAuthorizationHeader: true,
			},
		);
	}

	public async copy(
		folderVOs: FolderVO[],
		destination: FolderVO,
	): Promise<FolderResponse> {
		const data = folderVOs.map((folderVO) => ({
			FolderVO: new FolderVO(folderVO),
			FolderDestVO: {
				folder_linkId: destination.folder_linkId,
			},
		}));

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/copy',
			data,
			{
				ResponseClass: FolderResponse,
				useAuthorizationHeader: true,
			},
		);
	}

	public async getPublicRoot(archiveNbr: string) {
		const data = [
			{
				ArchiveVO: {
					archiveNbr,
				},
			},
		];

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/getPublicRoot',
			data,
			{ ResponseClass: FolderResponse },
		);
	}

	public async sort(folderVOs: FolderVO[]): Promise<FolderResponse> {
		const data = folderVOs.map((folderVO) => ({
			FolderVO: new FolderVO({
				folder_linkId: folderVO.folder_linkId,
				sort: folderVO.sort,
			}),
		}));

		return await this.http.sendRequestPromise<FolderResponse>(
			'/folder/sort',
			data,
			{
				ResponseClass: FolderResponse,
			},
		);
	}

	public async createZip(items: ItemVO[]): Promise<FolderResponse> {
		const data = [
			{
				ZipVO: {
					items: items.map((i) => i.archiveNbr).join(','),
				},
			},
		];

		return await this.http.sendRequestPromise<FolderResponse>(
			'/zip/post',
			data,
			{
				ResponseClass: FolderResponse,
			},
		);
	}
}

export class FolderResponse extends BaseResponse {
	public getFolderVO(
		initChildren?: boolean,
		dataStatus: DataStatus = DataStatus.Placeholder,
	) {
		const data = this.getResultsData();
		if (!data || !data.length) {
			return null;
		}

		return new FolderVO(data[0][0].FolderVO, initChildren, dataStatus);
	}

	public getFolderVOs(initChildren?: boolean) {
		const data = this.getResultsData();

		return data.map((result) => new FolderVO(result[0].FolderVO, initChildren));
	}
}
