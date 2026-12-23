import { MockBuilder, MockRender, ngMocks } from 'ng-mocks';
import {
	RecordPreviewState,
	UnreadyPreviewState,
} from '@models/record-preview-state';
import { RecordConversionStatusComponent } from './record-conversion-status.component';

describe('RecordConversionStatusComponent', () => {
	beforeEach(async () => {
		await MockBuilder(RecordConversionStatusComponent);
	});

	function shownStatus(
		previewState: UnreadyPreviewState,
		needsSupport = false,
	): string | undefined {
		MockRender(RecordConversionStatusComponent, {
			previewState,
			needsSupport,
		});
		const status = ngMocks.find('.processing-status', null);
		return status
			? ngMocks
					.findAll(status, 'span')
					.map((span) => span.nativeElement.textContent.trim())
					.join(' ')
			: undefined;
	}

	it('says the file is stored and still processing', () => {
		expect(shownStatus(RecordPreviewState.Preparing)).toBe(
			'Stored • Processing...',
		);
	});

	it('says the file could not be converted', () => {
		expect(shownStatus(RecordPreviewState.Failed)).toBe("Couldn't convert");
	});

	it('says the file still could not be converted once support is needed', () => {
		expect(shownStatus(RecordPreviewState.Failed, true)).toBe(
			"Still couldn't convert",
		);
	});

	it('shows nothing for a file it cannot convert at all', () => {
		expect(shownStatus(RecordPreviewState.Unavailable)).toBeUndefined();
	});
});
