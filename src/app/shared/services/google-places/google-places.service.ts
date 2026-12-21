import { Injectable } from '@angular/core';
import { LocnVOData } from '@models';
import { Coordinates } from '@shared/utilities/coordinates';

export interface PlaceSuggestion {
	placeId: string;
	name: string;
	address: string;
}

export interface PlaceDetails {
	placeAndAddress: LocnVOData;
	coordinates: Coordinates | null;
}

// geometry.location is billed in the same Basic Data tier as the name and address.
const PLACE_DETAILS_FIELDS = [
	'name',
	'address_components',
	'geometry.location',
];

const isPlacesLibraryLoaded = (): boolean =>
	typeof google !== 'undefined' && !!google.maps?.places;

const isNoPlacesFoundError = (error: unknown): boolean =>
	(error as google.maps.MapsNetworkError)?.code ===
	google.maps.places.PlacesServiceStatus.ZERO_RESULTS;

const convertPredictionToPlaceSuggestion = (
	prediction: google.maps.places.AutocompletePrediction,
): PlaceSuggestion => ({
	placeId: prediction.place_id,
	name: prediction.structured_formatting?.main_text ?? prediction.description,
	address: prediction.structured_formatting?.secondary_text ?? '',
});

const convertPlaceToPlaceAndAddress = (
	place: google.maps.places.PlaceResult,
): LocnVOData => {
	const findAddressPart = (...addressPartTypes: string[]): string | undefined =>
		addressPartTypes
			.map(
				(addressPartType) =>
					place.address_components?.find((addressComponent) =>
						addressComponent.types.includes(addressPartType),
					)?.long_name,
			)
			.find(Boolean) ?? undefined;
	const streetAddress = [
		findAddressPart('street_number'),
		findAddressPart('route'),
	]
		.filter(Boolean)
		.join(' ');
	return {
		name: place.name || undefined,
		sublocation: streetAddress || undefined,
		city: findAddressPart('locality', 'postal_town'),
		adminOneName: findAddressPart('administrative_area_level_1'),
		postalCode: findAddressPart('postal_code'),
		country: findAddressPart('country'),
	};
};

const convertPlaceToCoordinates = (
	place: google.maps.places.PlaceResult,
): Coordinates | null => {
	const location = place.geometry?.location;
	return location
		? { latitude: location.lat(), longitude: location.lng() }
		: null;
};

// Uses the classic Places API: our key is refused by Places API (New).
@Injectable({
	providedIn: 'root',
})
export class GooglePlacesService {
	// Google bills a search session as one only when the place details are
	// fetched with the same session token as the searches.
	private sessionToken: google.maps.places.AutocompleteSessionToken | null =
		null;

	public async searchPlaces(searchText: string): Promise<PlaceSuggestion[]> {
		const trimmedSearchText = searchText.trim();
		if (!trimmedSearchText || !isPlacesLibraryLoaded()) {
			return [];
		}
		this.sessionToken ??= new google.maps.places.AutocompleteSessionToken();
		const autocompleteService = new google.maps.places.AutocompleteService();
		try {
			const { predictions } = await autocompleteService.getPlacePredictions({
				input: trimmedSearchText,
				sessionToken: this.sessionToken,
			});
			return (predictions ?? []).map(convertPredictionToPlaceSuggestion);
		} catch (error) {
			if (isNoPlacesFoundError(error)) {
				return [];
			}
			throw error;
		}
	}

	public async getPlaceDetails(placeId: string): Promise<PlaceDetails> {
		if (!isPlacesLibraryLoaded()) {
			throw new Error('Google Places is not loaded.');
		}
		const sessionToken = this.sessionToken ?? undefined;
		this.sessionToken = null;
		const place = await this.fetchPlaceDetails({
			placeId,
			fields: PLACE_DETAILS_FIELDS,
			sessionToken,
		});
		return {
			placeAndAddress: convertPlaceToPlaceAndAddress(place),
			coordinates: convertPlaceToCoordinates(place),
		};
	}

	private async fetchPlaceDetails(
		request: google.maps.places.PlaceDetailsRequest,
	): Promise<google.maps.places.PlaceResult> {
		const placesService = new google.maps.places.PlacesService(
			document.createElement('div'),
		);
		return await new Promise((resolve, reject) => {
			placesService.getDetails(request, (place, status) => {
				if (status === google.maps.places.PlacesServiceStatus.OK && place) {
					resolve(place);
				} else {
					reject(new Error(`Google place details failed: ${status}`));
				}
			});
		});
	}
}
