import { DatePipe } from '@angular/common';
import { DefaultUrlSerializer, UrlTree } from '@angular/router';
import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import { WidgetLoadState } from '../../../../core/data-access/widget-load-state';
import { WidgetCardComponent } from '../../../../ui/widget-card/widget-card.component';
import { OwnedArchiveListItem } from '../../data-access/owned-archive';
import {
	ArchiveListWidgetComponent,
	buildArchiveInitials,
} from './archive-list-widget.component';

const urlSerializer = new DefaultUrlSerializer();
const TRANSPARENT_PIXEL_IMAGE_URL =
	'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

function buildOwnedArchiveListItem(
	ownedArchiveOverrides: Partial<OwnedArchiveListItem> = {},
): OwnedArchiveListItem {
	return {
		archiveId: '1',
		name: 'Family History',
		createdAt: '2026-01-02T12:00:00Z',
		profileImageUrl: null,
		openArchiveLink: urlSerializer.parse(
			'/app/private?targetArchiveNbr=0001-0001',
		),
		...ownedArchiveOverrides,
	};
}

describe('buildArchiveInitials', () => {
	it('should use the first letters of the first two words', () => {
		expect(buildArchiveInitials('family history of us')).toBe('FH');
	});

	it('should cope with extra spaces and single words', () => {
		expect(buildArchiveInitials('  Smith  ')).toBe('S');
	});
});

describe('ArchiveListWidgetComponent', () => {
	beforeEach(async () => {
		await MockBuilder(ArchiveListWidgetComponent)
			.keep(WidgetCardComponent)
			.keep(DatePipe);
	});

	function renderArchiveListWidget(
		ownedArchivesLoadState: WidgetLoadState<OwnedArchiveListItem[]>,
	) {
		return MockRender(ArchiveListWidgetComponent, { ownedArchivesLoadState });
	}

	function readArchiveNames(): string[] {
		return ngMocks
			.findAll('.archive-list__name')
			.map((archiveName) => ngMocks.formatText(archiveName));
	}

	it('should list the owned archives with links that open them in the old app', () => {
		renderArchiveListWidget({
			status: 'ready',
			value: [
				buildOwnedArchiveListItem(),
				buildOwnedArchiveListItem({
					archiveId: '2',
					name: 'Work',
					openArchiveLink: urlSerializer.parse(
						'/app/private?targetArchiveNbr=0001-0002',
					),
				}),
			],
		});

		expect(readArchiveNames()).toEqual([
			'The Family History Archive',
			'The Work Archive',
		]);

		expect(
			ngMocks
				.findAll('a.archive-list__item')
				.map((archiveLink) =>
					urlSerializer.serialize(
						ngMocks.input<UrlTree>(archiveLink, 'routerLink'),
					),
				),
		).toEqual([
			'/app/private?targetArchiveNbr=0001-0001',
			'/app/private?targetArchiveNbr=0001-0002',
		]);

		expect(ngMocks.formatText(ngMocks.find('.widget-card__subheading'))).toBe(
			'2 archives',
		);

		expect(ngMocks.formatText(ngMocks.find('.archive-list__meta'))).toBe(
			'Created Jan 2, 2026',
		);
	});

	it('should use the singular for one archive', () => {
		renderArchiveListWidget({
			status: 'ready',
			value: [buildOwnedArchiveListItem()],
		});

		expect(ngMocks.formatText(ngMocks.find('.widget-card__subheading'))).toBe(
			'1 archive',
		);
	});

	it('should say so when the account owns no archives', () => {
		renderArchiveListWidget({ status: 'ready', value: [] });

		expect(ngMocks.formatText(ngMocks.find('.archive-list__empty'))).toBe(
			"You don't own any archives yet.",
		);
	});

	it('should show the profile image and fall back to initials when it fails to load', () => {
		const fixture = renderArchiveListWidget({
			status: 'ready',
			value: [
				buildOwnedArchiveListItem({
					profileImageUrl: TRANSPARENT_PIXEL_IMAGE_URL,
				}),
			],
		});

		expect(ngMocks.findAll('.archive-list__avatar--initials').length).toBe(0);

		const renderedArchiveList: HTMLElement = fixture.nativeElement;
		renderedArchiveList
			.querySelector('img.archive-list__avatar--image')
			?.dispatchEvent(new Event('error'));
		fixture.detectChanges();

		expect(
			renderedArchiveList.querySelector('img.archive-list__avatar--image'),
		).toBeNull();

		expect(
			renderedArchiveList.querySelector('.archive-list__avatar--initials')
				?.textContent,
		).toBe('FH');
	});

	it('should ask for a new archive when the create button is clicked', () => {
		const fixture = renderArchiveListWidget({ status: 'ready', value: [] });
		const createArchiveRequested = jasmine.createSpy('createArchiveRequested');
		fixture.point.componentInstance.createArchiveRequested.subscribe(
			createArchiveRequested,
		);

		ngMocks.click('.archive-list__create-archive');

		expect(createArchiveRequested).toHaveBeenCalled();
	});
});
