import {
	LocationQualifierFlags,
	LocnVOData,
	locationPrecisionFromQualifiers,
} from '@models';
import type { StelaLocationInput } from '@shared/services/api/record.repo';
import { Coordinates } from '@shared/utilities/coordinates';

const presentOrNull = (value: string | undefined): string | null =>
	value?.trim() || null;

export const buildPlaceLocationInput = (
	location: LocnVOData,
	qualifiers: LocationQualifierFlags,
): StelaLocationInput => ({
	name: presentOrNull(location.name),
	sublocation: presentOrNull(location.sublocation),
	city: presentOrNull(location.city),
	state: presentOrNull(location.adminOneName),
	postalCode: presentOrNull(location.postalCode),
	country: presentOrNull(location.country),
	precision: locationPrecisionFromQualifiers(qualifiers),
});

export const buildCoordinatesLocationInput = (
	coordinates: Coordinates | null,
): StelaLocationInput => ({
	latitude: coordinates?.latitude ?? null,
	longitude: coordinates?.longitude ?? null,
});
