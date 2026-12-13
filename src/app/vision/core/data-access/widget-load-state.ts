import { HttpResourceRef } from '@angular/common/http';

export type WidgetLoadStatus = 'loading' | 'error' | 'ready';

export type WidgetLoadState<LoadedValue> =
	| { status: 'loading' }
	| { status: 'error' }
	| { status: 'ready'; value: LoadedValue };

export function toWidgetLoadState<ResponseBody, LoadedValue>(
	httpResource: HttpResourceRef<ResponseBody | undefined>,
	selectLoadedValue: (responseBody: ResponseBody) => LoadedValue,
): WidgetLoadState<LoadedValue> {
	if (httpResource.error() !== undefined) {
		return { status: 'error' };
	}
	const responseBody = httpResource.hasValue()
		? httpResource.value()
		: undefined;
	if (responseBody === undefined) {
		return { status: 'loading' };
	}
	return { status: 'ready', value: selectLoadedValue(responseBody) };
}
