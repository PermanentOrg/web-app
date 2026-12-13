import { formatPlaceOrAddress, hasPlaceOrAddress } from './place-or-address';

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

describe('formatPlaceOrAddress', () => {
	it('joins the place name and address', () => {
		expect(
			formatPlaceOrAddress({
				name: 'Cabo da Roca',
				sublocation: 'Estrada do Cabo da Roca',
				city: 'Colares',
				adminOneName: 'Lisbon',
				postalCode: '2705-001',
				country: 'Portugal',
			}),
		).toBe(
			'Cabo da Roca, Estrada do Cabo da Roca, Colares, Lisbon, 2705-001, Portugal',
		);
	});

	it('leaves out blank fields', () => {
		expect(formatPlaceOrAddress({ name: 'Cabo da Roca', city: '  ' })).toBe(
			'Cabo da Roca',
		);
	});

	it('gives nothing for a location with no place or address', () => {
		expect(formatPlaceOrAddress({ latitude: 38.7, longitude: -9.4 })).toBe('');
		expect(formatPlaceOrAddress(null)).toBe('');
	});
});
