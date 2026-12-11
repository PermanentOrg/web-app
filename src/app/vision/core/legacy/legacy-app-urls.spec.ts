import {
	LEGACY_PRIVATE_FILES_URL,
	buildLegacySwitchToArchiveUrl,
} from './legacy-app-urls';

describe('buildLegacySwitchToArchiveUrl', () => {
	it('should open the private files of the given archive', () => {
		expect(buildLegacySwitchToArchiveUrl('0001-abcd')).toBe(
			`${LEGACY_PRIVATE_FILES_URL}?targetArchiveNbr=0001-abcd`,
		);
	});

	it('should encode the archive number', () => {
		expect(buildLegacySwitchToArchiveUrl('a&b c')).toBe(
			`${LEGACY_PRIVATE_FILES_URL}?targetArchiveNbr=a%26b+c`,
		);
	});
});
