import { provideHttpClient } from '@angular/common/http';
import {
	HttpTestingController,
	TestRequest,
	provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import {
	TestBed,
	discardPeriodicTasks,
	fakeAsync,
	flushMicrotasks,
	tick,
} from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { buildLegacySwitchToArchiveUrl } from '../../../core/legacy/legacy-app-urls';
import {
	TEST_STELA_API_BASE_URL,
	provideTestStelaApiBaseUrl,
} from '../../../testing/provide-test-stela-api-base-url';
import {
	DashboardFacade,
	GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS,
	GENERATING_AVATAR_POLL_LIMIT_MILLISECONDS,
	OWNED_ARCHIVES_PAGE_SIZE,
	isArchiveAvatarStillGenerating,
	pickSmallestArchiveThumbnailUrl,
} from './dashboard.facade';
import { ArchiveThumbnailUrls, OwnedArchive } from './owned-archive';

const CHECKLIST_URL = `${TEST_STELA_API_BASE_URL}/events/checklist`;
const OWNED_ARCHIVES_URL = `${TEST_STELA_API_BASE_URL}/archives`;

const NO_THUMBNAIL_URLS: ArchiveThumbnailUrls = {
	width200: null,
	width500: null,
	width1000: null,
	width2000: null,
};

function buildOwnedArchive(
	ownedArchiveOverrides: Partial<OwnedArchive> = {},
): OwnedArchive {
	return {
		archiveId: '1',
		archiveNbr: '0001-0001',
		name: 'Family',
		createdAt: '2026-01-02T03:04:05Z',
		status: 'status.generic.ok',
		thumbnailUrls: {
			...NO_THUMBNAIL_URLS,
			width200: 'https://cdn.test/200.jpg',
		},
		...ownedArchiveOverrides,
	};
}

const ARCHIVE_STILL_GENERATING_AVATAR = buildOwnedArchive({
	status: 'status.archive.gen_avatar',
	thumbnailUrls: NO_THUMBNAIL_URLS,
});

describe('pickSmallestArchiveThumbnailUrl', () => {
	it('should pick the smallest thumbnail there is', () => {
		expect(
			pickSmallestArchiveThumbnailUrl({
				...NO_THUMBNAIL_URLS,
				width500: '500.jpg',
				width2000: '2000.jpg',
			}),
		).toBe('500.jpg');
	});

	it('should return null when there are no thumbnails', () => {
		expect(pickSmallestArchiveThumbnailUrl(NO_THUMBNAIL_URLS)).toBeNull();
	});
});

describe('isArchiveAvatarStillGenerating', () => {
	it('should be true for both spellings of the generating status while there is no thumbnail', () => {
		expect(
			isArchiveAvatarStillGenerating(ARCHIVE_STILL_GENERATING_AVATAR),
		).toBeTrue();

		expect(
			isArchiveAvatarStillGenerating({
				...ARCHIVE_STILL_GENERATING_AVATAR,
				status: 'generate-avatar',
			}),
		).toBeTrue();
	});

	it('should be false once a thumbnail exists', () => {
		expect(
			isArchiveAvatarStillGenerating({
				...ARCHIVE_STILL_GENERATING_AVATAR,
				thumbnailUrls: { ...NO_THUMBNAIL_URLS, width200: '200.jpg' },
			}),
		).toBeFalse();
	});

	it('should be false for any other status', () => {
		expect(isArchiveAvatarStillGenerating(buildOwnedArchive())).toBeFalse();
	});
});

describe('DashboardFacade', () => {
	let httpTestingController: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [
				DashboardFacade,
				provideHttpClient(),
				provideHttpClientTesting(),
				provideRouter([]),
				provideTestStelaApiBaseUrl(),
			],
		});
		httpTestingController = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTestingController.verify();
	});

	function expectOwnedArchivesRequest(): TestRequest {
		return httpTestingController.expectOne(
			(request) => request.url === OWNED_ARCHIVES_URL,
		);
	}

	function createDashboardFacade(): DashboardFacade {
		const dashboardFacade = TestBed.inject(DashboardFacade);
		TestBed.tick();
		return dashboardFacade;
	}

	it('should load the checklist with the archive created item completed', async () => {
		const dashboardFacade = createDashboardFacade();
		expectOwnedArchivesRequest().flush({ items: [], pagination: {} });

		expect(dashboardFacade.checklistLoadState()).toEqual({
			status: 'loading',
		});

		httpTestingController.expectOne(CHECKLIST_URL).flush({
			checklistItems: [
				{ id: 'archiveCreated', title: 'Create', completed: false },
				{ id: 'firstUpload', title: 'Upload', completed: false },
			],
		});
		await TestBed.inject(ApplicationRef).whenStable();

		expect(dashboardFacade.checklistLoadState()).toEqual({
			status: 'ready',
			value: [
				{ id: 'archiveCreated', title: 'Create', completed: true },
				{ id: 'firstUpload', title: 'Upload', completed: false },
			],
		});
	});

	it('should ask stela only for the archives the account owns', () => {
		createDashboardFacade();
		httpTestingController
			.expectOne(CHECKLIST_URL)
			.flush({ checklistItems: [] });

		const ownedArchivesRequest = expectOwnedArchivesRequest();

		expect(
			ownedArchivesRequest.request.params.get('callerMembershipRole'),
		).toBe('owner');

		expect(ownedArchivesRequest.request.params.get('pageSize')).toBe(
			String(OWNED_ARCHIVES_PAGE_SIZE),
		);
		ownedArchivesRequest.flush({ items: [], pagination: {} });
	});

	it('should turn owned archives into list items that open the archive in the old app', async () => {
		const dashboardFacade = createDashboardFacade();
		httpTestingController
			.expectOne(CHECKLIST_URL)
			.flush({ checklistItems: [] });
		expectOwnedArchivesRequest().flush({
			items: [buildOwnedArchive()],
			pagination: {},
		});
		await TestBed.inject(ApplicationRef).whenStable();

		const ownedArchivesLoadState = dashboardFacade.ownedArchivesLoadState();
		if (ownedArchivesLoadState.status !== 'ready') {
			fail('owned archives should be ready');
			return;
		}
		const [ownedArchiveListItem] = ownedArchivesLoadState.value;

		expect(ownedArchiveListItem.name).toBe('Family');
		expect(ownedArchiveListItem.profileImageUrl).toBe(
			'https://cdn.test/200.jpg',
		);

		expect(
			TestBed.inject(Router).serializeUrl(ownedArchiveListItem.openArchiveLink),
		).toBe(buildLegacySwitchToArchiveUrl('0001-0001'));
	});

	it('should report an error and load again when asked to', async () => {
		const dashboardFacade = createDashboardFacade();
		httpTestingController
			.expectOne(CHECKLIST_URL)
			.flush({ checklistItems: [] });
		expectOwnedArchivesRequest().flush(null, { status: 500, statusText: '' });
		await TestBed.inject(ApplicationRef).whenStable();

		expect(dashboardFacade.ownedArchivesLoadState()).toEqual({
			status: 'error',
		});

		dashboardFacade.reloadOwnedArchives();
		TestBed.tick();
		expectOwnedArchivesRequest().flush({ items: [], pagination: {} });
		await TestBed.inject(ApplicationRef).whenStable();

		expect(dashboardFacade.ownedArchivesLoadState()).toEqual({
			status: 'ready',
			value: [],
		});
	});

	it('should reload the checklist when asked to', async () => {
		const dashboardFacade = createDashboardFacade();
		httpTestingController
			.expectOne(CHECKLIST_URL)
			.flush({ checklistItems: [] });
		expectOwnedArchivesRequest().flush({ items: [], pagination: {} });
		await TestBed.inject(ApplicationRef).whenStable();

		dashboardFacade.reloadChecklist();
		TestBed.tick();

		httpTestingController
			.expectOne(CHECKLIST_URL)
			.flush({ checklistItems: [] });
	});

	describe('while an archive avatar is still generating', () => {
		function settleResponses(): void {
			flushMicrotasks();
			TestBed.tick();
		}

		it('should reload the archives until the avatar is ready', fakeAsync(() => {
			createDashboardFacade();
			httpTestingController
				.expectOne(CHECKLIST_URL)
				.flush({ checklistItems: [] });
			expectOwnedArchivesRequest().flush({
				items: [ARCHIVE_STILL_GENERATING_AVATAR],
				pagination: {},
			});
			settleResponses();

			tick(GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS - 1);
			TestBed.tick();
			httpTestingController.expectNone(
				(request) => request.url === OWNED_ARCHIVES_URL,
			);

			tick(1);
			TestBed.tick();
			expectOwnedArchivesRequest().flush({
				items: [buildOwnedArchive()],
				pagination: {},
			});
			settleResponses();

			tick(GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS);
			TestBed.tick();
			httpTestingController.expectNone(
				(request) => request.url === OWNED_ARCHIVES_URL,
			);
			discardPeriodicTasks();
		}));

		it('should stop reloading after the poll limit', fakeAsync(() => {
			createDashboardFacade();
			httpTestingController
				.expectOne(CHECKLIST_URL)
				.flush({ checklistItems: [] });
			expectOwnedArchivesRequest().flush({
				items: [ARCHIVE_STILL_GENERATING_AVATAR],
				pagination: {},
			});
			settleResponses();

			const maximumPollCount =
				GENERATING_AVATAR_POLL_LIMIT_MILLISECONDS /
				GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS;
			for (let pollCount = 0; pollCount < maximumPollCount; pollCount += 1) {
				tick(GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS);
				TestBed.tick();
				expectOwnedArchivesRequest().flush({
					items: [ARCHIVE_STILL_GENERATING_AVATAR],
					pagination: {},
				});
				settleResponses();
			}

			tick(GENERATING_AVATAR_POLL_INTERVAL_MILLISECONDS);
			TestBed.tick();
			httpTestingController.expectNone(
				(request) => request.url === OWNED_ARCHIVES_URL,
			);
			discardPeriodicTasks();
		}));
	});
});
