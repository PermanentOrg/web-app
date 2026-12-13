import { formatPlaceOrAddress } from './place-or-address';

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
