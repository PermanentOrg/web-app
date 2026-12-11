import { UrlTree } from '@angular/router';

export interface ArchiveThumbnailUrls {
	width200: string | null;
	width500: string | null;
	width1000: string | null;
	width2000: string | null;
}

export interface OwnedArchive {
	archiveId: string;
	archiveNbr: string;
	name: string;
	createdAt: string;
	status: string;
	thumbnailUrls: ArchiveThumbnailUrls;
}

export interface OwnedArchiveListItem {
	archiveId: string;
	name: string;
	createdAt: string;
	profileImageUrl: string | null;
	openArchiveLink: UrlTree;
}

export interface ArchiveSearchResponseBody {
	items: OwnedArchive[];
	pagination: {
		nextCursor?: string;
		nextPage?: string;
		totalPages: number;
	};
}
