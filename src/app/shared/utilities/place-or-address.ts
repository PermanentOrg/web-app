import { LocnVOData } from '@models';
import type { KeysOfType } from '@shared/utilities/keysoftype';

const DISPLAYED_PLACE_AND_ADDRESS_FIELDS: Array<
	KeysOfType<LocnVOData, string | undefined>
> = ['name', 'sublocation', 'city', 'adminOneName', 'postalCode', 'country'];

export const formatPlaceOrAddress = (
	location: LocnVOData | null | undefined,
): string =>
	DISPLAYED_PLACE_AND_ADDRESS_FIELDS.map((field) => location?.[field]?.trim())
		.filter(Boolean)
		.join(', ');
