import { LocnVOData } from '@models';

const PLACE_AND_ADDRESS_FIELDS: Array<keyof LocnVOData> = [
	'name',
	'sublocation',
	'streetNumber',
	'streetName',
	'locality',
	'city',
	'adminTwoName',
	'adminOneName',
	'postalCode',
	'country',
];

export const hasPlaceOrAddress = (
	location: LocnVOData | null | undefined,
): boolean => PLACE_AND_ADDRESS_FIELDS.some((field) => !!location?.[field]);
