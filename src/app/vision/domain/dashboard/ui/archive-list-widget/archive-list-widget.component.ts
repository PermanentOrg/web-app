import { DatePipe } from '@angular/common';
import {
	ChangeDetectionStrategy,
	Component,
	computed,
	input,
	output,
	signal,
} from '@angular/core';
import { MatButton } from '@angular/material/button';
import {
	MatListItem,
	MatListItemAvatar,
	MatListItemLine,
	MatListItemTitle,
	MatNavList,
} from '@angular/material/list';
import { RouterLink } from '@angular/router';
import { faBoxArchive } from '@fortawesome/pro-regular-svg-icons';
import { WidgetLoadState } from '../../../../core/data-access/widget-load-state';
import { WidgetCardComponent } from '../../../../ui/widget-card/widget-card.component';
import { OwnedArchiveListItem } from '../../data-access/owned-archive';

export function buildArchiveInitials(archiveName: string): string {
	return archiveName
		.trim()
		.split(/\s+/)
		.filter((nameWord) => nameWord.length > 0)
		.slice(0, 2)
		.map((nameWord) => nameWord.charAt(0).toUpperCase())
		.join('');
}

@Component({
	selector: 'pr-vision-archive-list-widget',
	imports: [
		DatePipe,
		MatButton,
		MatListItem,
		MatListItemAvatar,
		MatListItemLine,
		MatListItemTitle,
		MatNavList,
		RouterLink,
		WidgetCardComponent,
	],
	templateUrl: './archive-list-widget.component.html',
	styleUrl: './archive-list-widget.component.scss',
	changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ArchiveListWidgetComponent {
	public readonly ownedArchivesLoadState =
		input.required<WidgetLoadState<OwnedArchiveListItem[]>>();
	public readonly retryRequested = output();
	public readonly createArchiveRequested = output();

	protected readonly archiveIcon = faBoxArchive;

	private readonly failedProfileImageUrls = signal<ReadonlySet<string>>(
		new Set(),
	);

	protected readonly displayedOwnedArchives = computed(() => {
		const ownedArchivesLoadState = this.ownedArchivesLoadState();
		const ownedArchives =
			ownedArchivesLoadState.status === 'ready'
				? ownedArchivesLoadState.value
				: [];
		const failedProfileImageUrls = this.failedProfileImageUrls();
		return ownedArchives.map((ownedArchive) => ({
			...ownedArchive,
			initials: buildArchiveInitials(ownedArchive.name),
			displayedProfileImageUrl:
				ownedArchive.profileImageUrl !== null &&
				!failedProfileImageUrls.has(ownedArchive.profileImageUrl)
					? ownedArchive.profileImageUrl
					: null,
		}));
	});

	protected readonly ownedArchiveCountLabel = computed(() => {
		if (this.ownedArchivesLoadState().status !== 'ready') {
			return '';
		}
		const ownedArchiveCount = this.displayedOwnedArchives().length;
		return ownedArchiveCount === 1
			? '1 archive'
			: `${ownedArchiveCount} archives`;
	});

	protected showInitialsInsteadOfProfileImage(
		failedProfileImageUrl: string,
	): void {
		this.failedProfileImageUrls.update(
			(previouslyFailedProfileImageUrls) =>
				new Set([...previouslyFailedProfileImageUrls, failedProfileImageUrl]),
		);
	}
}
