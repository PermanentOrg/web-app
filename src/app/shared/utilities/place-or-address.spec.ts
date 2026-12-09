import { hasPlaceOrAddress } from './place-or-address';

describe('hasPlaceOrAddress', () => {
	it('finds a named place', () => {
		expect(hasPlaceOrAddress({ name: "Grandma's house" })).toBeTrue();
	});

	it('finds an address', () => {
		expect(
			hasPlaceOrAddress({ city: 'Lisbon', country: 'Portugal' }),
		).toBeTrue();
	});

	it('does not count coordinates as a place', () => {
		expect(
			hasPlaceOrAddress({ latitude: 38.70786, longitude: -9.400139 }),
		).toBeFalse();
	});

	it('does not count empty fields as a place', () => {
		expect(hasPlaceOrAddress({ name: '', city: '' })).toBeFalse();
	});

	it('does not count blank fields as a place', () => {
		expect(hasPlaceOrAddress({ name: '   ', city: '\t' })).toBeFalse();
	});

	it('finds nothing in a missing location', () => {
		expect(hasPlaceOrAddress(null)).toBeFalse();
	});
});
