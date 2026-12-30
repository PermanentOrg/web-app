import { TestBed } from '@angular/core/testing';
import { MockBuilder } from 'ng-mocks';
import { FileFormat, GeneratedFileStatus } from '@models/file-vo';
import { RecordVO } from '@models/record-vo';
import { RecordPreviewState } from '@models/record-preview-state';
import { ApiService } from '@shared/services/api/api.service';
import { MessageService } from '@shared/services/message/message.service';
import { RecordConversionService } from './record-conversion.service';

const buildDocumentRecord = (
	accessCopyStatus: GeneratedFileStatus,
	processingRetryAttempts?: number,
	recordId = 42,
): RecordVO =>
	new RecordVO({
		recordId,
		type: 'type.record.document',
		FileVOs: [
			{ format: FileFormat.Original, type: 'type.file.document.docx' } as any,
		],
		accessCopyStatus,
		processingRetryAttempts,
	});

describe('RecordConversionService', () => {
	let recordConversion: RecordConversionService;

	beforeEach(async () => {
		await MockBuilder(RecordConversionService)
			.provide({
				provide: ApiService,
				useValue: {
					record: { requestReprocess: jasmine.createSpy().and.resolveTo() },
				},
			})
			.provide({
				provide: MessageService,
				useValue: { showError: jasmine.createSpy() },
			});
		recordConversion = TestBed.inject(RecordConversionService);
	});

	describe('requestReprocess', () => {
		let requestReprocessSpy: jasmine.Spy;
		let showErrorSpy: jasmine.Spy;

		beforeEach(() => {
			requestReprocessSpy = TestBed.inject(ApiService).record
				.requestReprocess as jasmine.Spy;
			showErrorSpy = TestBed.inject(MessageService).showError as jasmine.Spy;
		});

		it('asks stela to reprocess the record', async () => {
			const record = buildDocumentRecord(GeneratedFileStatus.Failed);

			await recordConversion.requestReprocess(record);

			expect(requestReprocessSpy).toHaveBeenCalledOnceWith(42);
		});

		it('shows the record as preparing to every place that reads the shared state, before stela answers', () => {
			requestReprocessSpy.and.returnValue(new Promise(() => {}));
			const record = buildDocumentRecord(GeneratedFileStatus.Failed);

			void recordConversion.requestReprocess(record);

			expect(
				TestBed.inject(RecordConversionService).getPreviewState(record),
			).toBe(RecordPreviewState.Preparing);
		});

		it('keeps showing preparing after stela accepts the request', async () => {
			const record = buildDocumentRecord(GeneratedFileStatus.Failed);

			await recordConversion.requestReprocess(record);

			expect(recordConversion.getPreviewState(record)).toBe(
				RecordPreviewState.Preparing,
			);
		});

		it('leaves other failed records as failed', async () => {
			const retriedRecord = buildDocumentRecord(GeneratedFileStatus.Failed);
			const otherRecord = buildDocumentRecord(
				GeneratedFileStatus.Failed,
				undefined,
				7,
			);

			await recordConversion.requestReprocess(retriedRecord);

			expect(recordConversion.getPreviewState(otherRecord)).toBe(
				RecordPreviewState.Failed,
			);
		});

		it('goes back to failed and shows an error when stela rejects the request', async () => {
			requestReprocessSpy.and.rejectWith(new Error('stela is down'));
			const record = buildDocumentRecord(GeneratedFileStatus.Failed);

			await recordConversion.requestReprocess(record);

			expect(recordConversion.getPreviewState(record)).toBe(
				RecordPreviewState.Failed,
			);

			expect(showErrorSpy).toHaveBeenCalledOnceWith({
				message: 'error.generic.internal',
				translate: true,
			});
		});
	});

	describe('needsSupport', () => {
		it('is false for a failed record that was never retried', () => {
			const record = buildDocumentRecord(GeneratedFileStatus.Failed, 0);

			expect(recordConversion.needsSupport(record)).toBeFalse();
		});

		it('is false for a failed record from a response without the retry count', () => {
			const record = buildDocumentRecord(GeneratedFileStatus.Failed);

			expect(recordConversion.needsSupport(record)).toBeFalse();
		});

		it('is true for a failed record that was already retried', () => {
			const record = buildDocumentRecord(GeneratedFileStatus.Failed, 1);

			expect(recordConversion.needsSupport(record)).toBeTrue();
		});

		it('is false while a retried record is processing again', () => {
			const record = buildDocumentRecord(GeneratedFileStatus.Processing, 1);

			expect(recordConversion.needsSupport(record)).toBeFalse();
		});

		it('is false right after the user asks for another retry', async () => {
			const record = buildDocumentRecord(GeneratedFileStatus.Failed, 1);

			await recordConversion.requestReprocess(record);

			expect(recordConversion.needsSupport(record)).toBeFalse();
		});
	});
});
