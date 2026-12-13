import { httpResource } from '@angular/common/http';
import { Injectable, computed, inject } from '@angular/core';
import { toWidgetLoadState } from '../data-access/widget-load-state';
import { StelaApiUrlService } from '../stela/stela-api-url.service';
import { CurrentAccountResponseBody } from './current-account';

@Injectable()
export class CurrentAccountFacade {
	private readonly stelaApiUrlService = inject(StelaApiUrlService);

	private readonly currentAccountResource =
		httpResource<CurrentAccountResponseBody>(() =>
			this.stelaApiUrlService.buildStelaApiUrl('/accounts/me'),
		);

	public readonly currentAccountLoadState = computed(() =>
		toWidgetLoadState(
			this.currentAccountResource,
			(responseBody) => responseBody.data,
		),
	);
}
