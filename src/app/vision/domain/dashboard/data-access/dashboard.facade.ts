import { httpResource } from '@angular/common/http';
import { Injectable, computed, effect, inject } from '@angular/core';
import { Router } from '@angular/router';
import { toWidgetLoadState } from '../../../core/data-access/widget-load-state';
import { buildLegacySwitchToArchiveUrl } from '../../../core/legacy/legacy-app-urls';
import { StelaApiUrlService } from '../../../core/stela/stela-api-url.service';
import {
	ChecklistResponseBody,
	markArchiveCreatedAsCompleted,
} from './checklist-item';
import {
	ArchiveSearchResponseBody,
	ArchiveThumbnailUrls,
	OwnedArchive,
	OwnedArchiveListItem,
} from './owned-archive';

export const OWNED_ARCHIVES_PAGE_SIZE = 50;
export const GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS = 5000;
export const GENERATING_AVATAR_POLL_LIMIT_MILLISECONDS = 60_000;
const MAXIMUM_GENERATING_AVATAR_POLL_COUNT =
	GENERATING_AVATAR_POLL_LIMIT_MILLISECONDS /
	GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS;

// Stela's archive search returns the raw database status, not the documented `generate-avatar`.
const GENERATING_AVATAR_ARCHIVE_STATUSES: ReadonlySet<string> = new Set([
	'generate-avatar',
	'status.archive.gen_avatar',
]);

export function pickSmallestArchiveThumbnailUrl(
	thumbnailUrls: ArchiveThumbnailUrls,
): string | null {
	return (
		thumbnailUrls.width200 ??
		thumbnailUrls.width500 ??
		thumbnailUrls.width1000 ??
		thumbnailUrls.width2000
	);
}

export function isArchiveAvatarStillGenerating(
	ownedArchive: OwnedArchive,
): boolean {
	return (
		GENERATING_AVATAR_ARCHIVE_STATUSES.has(ownedArchive.status) &&
		pickSmallestArchiveThumbnailUrl(ownedArchive.thumbnailUrls) === null
	);
}

@Injectable()
export class DashboardFacade {
	private readonly stelaApiUrlService = inject(StelaApiUrlService);
	private readonly router = inject(Router);

	private readonly checklistResource = httpResource<ChecklistResponseBody>(() =>
		this.stelaApiUrlService.buildStelaApiUrl('/events/checklist'),
	);

	private readonly ownedArchivesResource =
		httpResource<ArchiveSearchResponseBody>(() => ({
			url: this.stelaApiUrlService.buildStelaApiUrl('/archives'),
			params: {
				callerMembershipRole: 'owner',
				pageSize: OWNED_ARCHIVES_PAGE_SIZE,
			},
		}));

	public readonly checklistLoadState = computed(() =>
		toWidgetLoadState(this.checklistResource, (responseBody) =>
			markArchiveCreatedAsCompleted(responseBody.checklistItems),
		),
	);

	public readonly ownedArchivesLoadState = computed(() =>
		toWidgetLoadState(this.ownedArchivesResource, (responseBody) =>
			responseBody.items.map((ownedArchive) =>
				this.toOwnedArchiveListItem(ownedArchive),
			),
		),
	);

	private generatingAvatarPollCount = 0;

	private readonly reloadOwnedArchivesWhileAvatarsGenerate = effect(
		(onCleanup) => {
			const ownedArchivesResponseBody = this.ownedArchivesResource.hasValue()
				? this.ownedArchivesResource.value()
				: undefined;
			if (
				!ownedArchivesResponseBody?.items.some(isArchiveAvatarStillGenerating)
			) {
				this.generatingAvatarPollCount = 0;
				return;
			}
			if (
				this.generatingAvatarPollCount >= MAXIMUM_GENERATING_AVATAR_POLL_COUNT
			) {
				return;
			}
			const reloadTimeoutId = setTimeout(() => {
				this.generatingAvatarPollCount += 1;
				this.ownedArchivesResource.reload();
			}, GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS);
			onCleanup(() => {
				clearTimeout(reloadTimeoutId);
			});
		},
	);

	public reloadChecklist(): void {
		this.checklistResource.reload();
	}

	public reloadOwnedArchives(): void {
		this.generatingAvatarPollCount = 0;
		this.ownedArchivesResource.reload();
	}

	private toOwnedArchiveListItem(
		ownedArchive: OwnedArchive,
	): OwnedArchiveListItem {
		return {
			archiveId: ownedArchive.archiveId,
			name: ownedArchive.name,
			createdAt: ownedArchive.createdAt,
			profileImageUrl: pickSmallestArchiveThumbnailUrl(
				ownedArchive.thumbnailUrls,
			),
			openArchiveLink: this.router.parseUrl(
				buildLegacySwitchToArchiveUrl(ownedArchive.archiveNbr),
			),
		};
	}
}
