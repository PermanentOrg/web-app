import { httpResource, provideHttpClient } from '@angular/common/http';
import {
	HttpTestingController,
	provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { toWidgetLoadState } from './widget-load-state';

describe('toWidgetLoadState', () => {
	const resourceUrl = 'https://stela.test/api/v2/numbers';
	let httpTestingController: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [provideHttpClient(), provideHttpClientTesting()],
		});
		httpTestingController = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTestingController.verify();
	});

	function createNumbersResource() {
		const numbersResource = TestBed.runInInjectionContext(() =>
			httpResource<{ numbers: number[] }>(() => resourceUrl),
		);
		TestBed.tick();
		return numbersResource;
	}

	it('should be loading until the response arrives', () => {
		const numbersResource = createNumbersResource();

		expect(
			toWidgetLoadState(
				numbersResource,
				(responseBody) => responseBody.numbers,
			),
		).toEqual({ status: 'loading' });
		httpTestingController.expectOne(resourceUrl).flush({ numbers: [] });
	});

	it('should be ready with the selected value once the response arrives', async () => {
		const numbersResource = createNumbersResource();
		httpTestingController.expectOne(resourceUrl).flush({ numbers: [1, 2] });
		await TestBed.inject(ApplicationRef).whenStable();

		expect(
			toWidgetLoadState(
				numbersResource,
				(responseBody) => responseBody.numbers,
			),
		).toEqual({ status: 'ready', value: [1, 2] });
	});

	it('should report an error when the request fails', async () => {
		const numbersResource = createNumbersResource();
		httpTestingController
			.expectOne(resourceUrl)
			.flush(null, { status: 500, statusText: '' });
		await TestBed.inject(ApplicationRef).whenStable();

		expect(
			toWidgetLoadState(
				numbersResource,
				(responseBody) => responseBody.numbers,
			),
		).toEqual({ status: 'error' });
	});
});
