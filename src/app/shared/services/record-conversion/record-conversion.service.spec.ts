import { TestBed } from '@angular/core/testing';
import { MockBuilder } from 'ng-mocks';
import { FileFormat, GeneratedFileStatus } from '@models/file-vo';
import { RecordVO } from '@models/record-vo';
import { ApiService } from '@shared/services/api/api.service';
import { MessageService } from '@shared/services/message/message.service';
import { RecordConversionService } from './record-conversion.service';

const buildDocumentRecord = (
	accessCopyStatus: GeneratedFileStatus,
	processingRetryAttempts?: number,
): RecordVO =>
	new RecordVO({
		recordId: 42,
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
