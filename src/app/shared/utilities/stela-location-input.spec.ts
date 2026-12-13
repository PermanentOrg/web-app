import { DEFAULT_LOCATION_QUALIFIERS } from '@models';
import {
	buildCoordinatesLocationInput,
	buildPlaceLocationInput,
} from './stela-location-input';

describe('buildPlaceLocationInput', () => {
	it('sends every place and address field, with the state as state', () => {
		expect(
			buildPlaceLocationInput(
				{
					name: 'Cabo da Roca',
					sublocation: 'Estrada do Cabo da Roca',
					city: 'Colares',
					adminOneName: 'Lisbon',
					postalCode: '2705-001',
					country: 'Portugal',
				},
				DEFAULT_LOCATION_QUALIFIERS,
			),
		).toEqual({
			name: 'Cabo da Roca',
			sublocation: 'Estrada do Cabo da Roca',
			city: 'Colares',
			state: 'Lisbon',
			postalCode: '2705-001',
			country: 'Portugal',
			precision: null,
		});
	});

	it('clears empty and blank fields', () => {
		expect(
			buildPlaceLocationInput(
				{ name: '', city: '   ', country: 'Portugal' },
				DEFAULT_LOCATION_QUALIFIERS,
			),
		).toEqual({
			name: null,
			sublocation: null,
			city: null,
			state: null,
			postalCode: null,
			country: 'Portugal',
			precision: null,
		});
	});

	it('trims the fields it sends', () => {
		expect(
			buildPlaceLocationInput(
				{ city: '  Colares ' },
				DEFAULT_LOCATION_QUALIFIERS,
			).city,
		).toBe('Colares');
	});

	it('leaves coordinates alone', () => {
		const input = buildPlaceLocationInput(
			{ city: 'Colares', latitude: 38.78, longitude: -9.5 },
			DEFAULT_LOCATION_QUALIFIERS,
		);

		expect('latitude' in input).toBeFalse();
		expect('longitude' in input).toBeFalse();
	});

	[
		{ flags: {}, precision: null },
		{ flags: { approximate: true }, precision: 'approximate' },
		{ flags: { uncertain: true }, precision: 'uncertain' },
		{
			flags: { approximate: true, uncertain: true },
			precision: 'approximate-uncertain',
		},
		{ flags: { unknown: true }, precision: 'unknown' },
	].forEach(({ flags, precision }) => {
		it(`sends ${JSON.stringify(flags)} as a precision of ${precision}`, () => {
			expect(
				buildPlaceLocationInput(
					{},
					{ ...DEFAULT_LOCATION_QUALIFIERS, ...flags },
				).precision,
			).toBe(precision);
		});
	});

	it('keeps the place and address of an unknown place', () => {
		expect(
			buildPlaceLocationInput(
				{ city: 'Colares' },
				{ ...DEFAULT_LOCATION_QUALIFIERS, unknown: true },
			),
		).toEqual(
			jasmine.objectContaining({ city: 'Colares', precision: 'unknown' }),
		);
	});
});

describe('buildCoordinatesLocationInput', () => {
	it('sends only the coordinates', () => {
		expect(
			buildCoordinatesLocationInput({ latitude: 38.78, longitude: -9.5 }),
		).toEqual({ latitude: 38.78, longitude: -9.5 });
	});

	it('clears the coordinates', () => {
		expect(buildCoordinatesLocationInput(null)).toEqual({
			latitude: null,
			longitude: null,
		});
	});
});
