import { TestBed } from '@angular/core/testing';
import { GooglePlacesService } from './google-places.service';

interface FakePlace {
	name?: string;
	address_components?: Array<{ long_name: string; types: string[] }>;
}

const WESTIN_HOUSTON: FakePlace = {
	name: 'The Westin Houston Downtown',
	address_components: [
		{ long_name: '1520', types: ['street_number'] },
		{ long_name: 'Texas Avenue', types: ['route'] },
		{ long_name: 'Houston', types: ['locality', 'political'] },
		{ long_name: 'Harris County', types: ['administrative_area_level_2'] },
		{ long_name: 'Texas', types: ['administrative_area_level_1'] },
		{ long_name: 'United States', types: ['country', 'political'] },
		{ long_name: '77002', types: ['postal_code'] },
	],
};

describe('GooglePlacesService', () => {
	let service: GooglePlacesService;
	let getPlacePredictions: jasmine.Spy;
	let getDetails: jasmine.Spy;
	let createdSessionTokens: object[];
	let originalGoogle: unknown;

	const prediction = (
		placeId: string,
		name: string,
		address: string | undefined,
	) => ({
		place_id: placeId,
		description: `${name}, ${address}`,
		structured_formatting: { main_text: name, secondary_text: address },
	});

	const answerSearchWith = (...predictions: unknown[]): void => {
		getPlacePredictions.and.resolveTo({ predictions });
	};

	const answerDetailsWith = (place: FakePlace | null, status = 'OK'): void => {
		getDetails.and.callFake((_request, callback) => callback(place, status));
	};

	beforeEach(() => {
		originalGoogle = (window as any).google;
		getPlacePredictions = jasmine.createSpy('getPlacePredictions');
		getDetails = jasmine.createSpy('getDetails');
		createdSessionTokens = [];
		(window as any).google = {
			maps: {
				places: {
					AutocompleteService: class {
						getPlacePredictions = getPlacePredictions;
					},
					PlacesService: class {
						getDetails = getDetails;
					},
					AutocompleteSessionToken: class {
						constructor() {
							createdSessionTokens.push(this);
						}
					},
					PlacesServiceStatus: {
						OK: 'OK',
						ZERO_RESULTS: 'ZERO_RESULTS',
						NOT_FOUND: 'NOT_FOUND',
						REQUEST_DENIED: 'REQUEST_DENIED',
					},
				},
			},
		};
		answerSearchWith();
		TestBed.configureTestingModule({});
		service = TestBed.inject(GooglePlacesService);
	});

	afterEach(() => {
		(window as any).google = originalGoogle;
	});

	describe('searchPlaces', () => {
		it('should suggest each place with its name and address', async () => {
			answerSearchWith(
				prediction(
					'westin-houston',
					'The Westin Houston Downtown',
					'1520 Texas Ave, Houston, TX 77002, United States',
				),
			);

			expect(await service.searchPlaces('The Westin')).toEqual([
				{
					placeId: 'westin-houston',
					name: 'The Westin Houston Downtown',
					address: '1520 Texas Ave, Houston, TX 77002, United States',
				},
			]);
		});

		it('should leave the address empty when Google gives none', async () => {
			answerSearchWith(prediction('texas', 'Texas', undefined));

			const [suggestion] = await service.searchPlaces('Texas');

			expect(suggestion.address).toBe('');
		});

		it('should send the search text without surrounding spaces', async () => {
			await service.searchPlaces('  The Westin ');

			expect(getPlacePredictions).toHaveBeenCalledWith(
				jasmine.objectContaining({ input: 'The Westin' }),
			);
		});

		it('should not ask Google about blank text', async () => {
			expect(await service.searchPlaces('   ')).toEqual([]);

			expect(getPlacePredictions).not.toHaveBeenCalled();
		});

		it('should suggest nothing while Google Places is not loaded', async () => {
			(window as any).google = undefined;

			expect(await service.searchPlaces('The Westin')).toEqual([]);
		});

		it('should suggest nothing when Google finds no places', async () => {
			getPlacePredictions.and.rejectWith(
				Object.assign(new Error('No results'), { code: 'ZERO_RESULTS' }),
			);

			expect(await service.searchPlaces('qqqqqqqqqq')).toEqual([]);
		});

		it('should pass on a refused search', async () => {
			getPlacePredictions.and.rejectWith(
				Object.assign(new Error('Refused'), { code: 'REQUEST_DENIED' }),
			);

			await expectAsync(service.searchPlaces('The Westin')).toBeRejected();
		});

		it('should keep one session token across the searches of a session', async () => {
			await service.searchPlaces('The');
			await service.searchPlaces('The Westin');

			const [firstToken, secondToken] = getPlacePredictions.calls
				.allArgs()
				.map(([request]) => request.sessionToken);

			expect(createdSessionTokens.length).toBe(1);
			expect(secondToken).toBe(firstToken);
		});
	});

	describe('getPlaceAndAddress', () => {
		it('should turn the place into a place name and address', async () => {
			answerDetailsWith(WESTIN_HOUSTON);

			expect(await service.getPlaceAndAddress('westin-houston')).toEqual({
				name: 'The Westin Houston Downtown',
				sublocation: '1520 Texas Avenue',
				city: 'Houston',
				adminOneName: 'Texas',
				postalCode: '77002',
				country: 'United States',
			});
		});

		it('should ask Google only for the name and address, not the coordinates', async () => {
			answerDetailsWith(WESTIN_HOUSTON);

			await service.getPlaceAndAddress('westin-houston');

			expect(getDetails).toHaveBeenCalledWith(
				jasmine.objectContaining({
					placeId: 'westin-houston',
					fields: ['name', 'address_components'],
				}),
				jasmine.any(Function),
			);
		});

		it('should take the town when a place has no locality', async () => {
			answerDetailsWith({
				name: 'Royal Pump Room',
				address_components: [
					{ long_name: 'Harrogate', types: ['postal_town'] },
					{ long_name: 'United Kingdom', types: ['country'] },
				],
			});

			const place = await service.getPlaceAndAddress('pump-room');

			expect(place.city).toBe('Harrogate');
		});

		it('should leave out the address parts a place does not have', async () => {
			answerDetailsWith({
				name: 'Texas',
				address_components: [
					{ long_name: 'Texas', types: ['administrative_area_level_1'] },
					{ long_name: 'United States', types: ['country'] },
				],
			});

			expect(await service.getPlaceAndAddress('texas')).toEqual({
				name: 'Texas',
				sublocation: undefined,
				city: undefined,
				adminOneName: 'Texas',
				postalCode: undefined,
				country: 'United States',
			});
		});

		it('should look the place up in the same session as the searches', async () => {
			answerDetailsWith(WESTIN_HOUSTON);
			await service.searchPlaces('The Westin');
			const searchSessionToken =
				getPlacePredictions.calls.mostRecent().args[0].sessionToken;

			await service.getPlaceAndAddress('westin-houston');

			expect(getDetails.calls.mostRecent().args[0].sessionToken).toBe(
				searchSessionToken,
			);
		});

		it('should start a new session for the next search', async () => {
			answerDetailsWith(WESTIN_HOUSTON);
			await service.searchPlaces('The Westin');
			await service.getPlaceAndAddress('westin-houston');

			await service.searchPlaces('Sydney');

			expect(createdSessionTokens.length).toBe(2);
		});

		it('should fail while Google Places is not loaded', async () => {
			(window as any).google = undefined;

			await expectAsync(
				service.getPlaceAndAddress('westin-houston'),
			).toBeRejected();
		});

		it('should fail when Google cannot give the place details', async () => {
			answerDetailsWith(null, 'NOT_FOUND');

			await expectAsync(
				service.getPlaceAndAddress('westin-houston'),
			).toBeRejected();
		});
	});
});
