import { BaseVOData } from '@models/base-vo';

export type LocationPrecision =
	| 'unknown'
	| 'approximate'
	| 'uncertain'
	| 'approximate-uncertain';

export enum LocationQualifier {
	Approximate = 'approximate',
	Uncertain = 'uncertain',
	Unknown = 'unknown',
}

/**
 * How sure we are of a place. `approximate` and `uncertain` can both apply;
 * `unknown` stands alone and means there is nothing to record. All three off
 * means the place is known exactly.
 */
export interface LocationQualifierFlags {
	approximate: boolean;
	uncertain: boolean;
	unknown: boolean;
}

export const DEFAULT_LOCATION_QUALIFIERS: LocationQualifierFlags = {
	approximate: false,
	uncertain: false,
	unknown: false,
};

export const locationPrecisionFromQualifiers = ({
	approximate,
	uncertain,
	unknown,
}: LocationQualifierFlags): LocationPrecision | null => {
	if (unknown) {
		return 'unknown';
	}
	if (approximate && uncertain) {
		return 'approximate-uncertain';
	}
	if (approximate) {
		return 'approximate';
	}
	if (uncertain) {
		return 'uncertain';
	}
	return null;
};

// Matches on substrings because a place can be both approximate and uncertain.
export const locationQualifiersFromPrecision = (
	precision: LocationPrecision | null | undefined,
): LocationQualifierFlags => {
	if (!precision) {
		return { ...DEFAULT_LOCATION_QUALIFIERS };
	}
	if (precision === LocationQualifier.Unknown) {
		return { ...DEFAULT_LOCATION_QUALIFIERS, unknown: true };
	}
	return {
		approximate: precision.includes(LocationQualifier.Approximate),
		uncertain: precision.includes(LocationQualifier.Uncertain),
		unknown: false,
	};
};

export interface LocnVOData extends BaseVOData {
	locnId?: number;
	timeZoneId?: number;

	geoCodeLookup?: string;
	streetNumber?: string;
	streetName?: string;
	postalCode?: string;
	locality?: string;
	adminOneName?: string;
	adminOneCode?: string;
	adminTwoName?: string;
	adminTwoCode?: string;
	country?: string;
	countryCode?: string;
	geometryType?: string;
	latitude?: string | number;
	longitude?: string | number;
	boundSouth?: number;
	boundWest?: number;
	boundNorth?: number;
	boundEast?: number;
	geometryAsArray?: string;
	geoCodeType?: string;
	geoCodeResponseAsXml?: string;
	name?: string;
	sublocation?: string;
	city?: string;
	altitudeMeters?: number;
	locationPrecision?: LocationPrecision;
	status?: string;
	type?: string;
}
