import { Injectable, signal } from '@angular/core';
import { RecordVO } from '@models/record-vo';
import {
	RecordPreviewState,
	getRecordPreviewState,
} from '@models/record-preview-state';
import { ApiService } from '@shared/services/api/api.service';
import { MessageService } from '@shared/services/message/message.service';

export const CONTACT_SUPPORT_URL =
	'https://permanent.zohodesk.com/portal/en/newticket';

const RETRIES_BEFORE_SUPPORT = 1;

@Injectable({ providedIn: 'root' })
export class RecordConversionService {
	private readonly reprocessRequestedRecordIds = signal<ReadonlySet<number>>(
		new Set(),
	);

	constructor(
		private api: ApiService,
		private message: MessageService,
	) {}

	public getPreviewState(record: RecordVO): RecordPreviewState {
		const previewState = getRecordPreviewState(record);
		// stela keeps reporting failed until the new access copy exists
		return previewState === RecordPreviewState.Failed &&
			this.reprocessRequestedRecordIds().has(record.recordId)
			? RecordPreviewState.Preparing
			: previewState;
	}

	public needsSupport(record: RecordVO): boolean {
		return (
			this.getPreviewState(record) === RecordPreviewState.Failed &&
			(record.processingRetryAttempts ?? 0) >= RETRIES_BEFORE_SUPPORT
		);
	}

	public async requestReprocess(record: RecordVO): Promise<void> {
		this.setReprocessRequested(record.recordId, true);
		try {
			await this.api.record.requestReprocess(record.recordId);
		} catch {
			this.setReprocessRequested(record.recordId, false);
			this.message.showError({
				message: 'error.generic.internal',
				translate: true,
			});
		}
	}

	private setReprocessRequested(recordId: number, isRequested: boolean): void {
		this.reprocessRequestedRecordIds.update((recordIds) => {
			const updatedRecordIds = new Set(recordIds);
			if (isRequested) {
				updatedRecordIds.add(recordId);
			} else {
				updatedRecordIds.delete(recordId);
			}
			return updatedRecordIds;
		});
	}
}
