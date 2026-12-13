import { provideHttpClient } from '@angular/common/http';
import {
	HttpTestingController,
	provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import {
	TEST_STELA_API_BASE_URL,
	provideTestStelaApiBaseUrl,
} from '../../testing/provide-test-stela-api-base-url';
import { CurrentAccountFacade } from './current-account.facade';

describe('CurrentAccountFacade', () => {
	const currentAccountUrl = `${TEST_STELA_API_BASE_URL}/accounts/me`;
	let httpTestingController: HttpTestingController;

	beforeEach(() => {
		TestBed.configureTestingModule({
			providers: [
				CurrentAccountFacade,
				provideHttpClient(),
				provideHttpClientTesting(),
				provideTestStelaApiBaseUrl(),
			],
		});
		httpTestingController = TestBed.inject(HttpTestingController);
	});

	afterEach(() => {
		httpTestingController.verify();
	});

	it('should load the current account from stela', async () => {
		const currentAccountFacade = TestBed.inject(CurrentAccountFacade);
		TestBed.tick();

		expect(currentAccountFacade.currentAccountLoadState()).toEqual({
			status: 'loading',
		});

		httpTestingController.expectOne(currentAccountUrl).flush({
			data: {
				fullName: 'Ada Lovelace',
				primaryEmail: { address: 'ada@example.org' },
			},
		});
		await TestBed.inject(ApplicationRef).whenStable();

		expect(currentAccountFacade.currentAccountLoadState()).toEqual({
			status: 'ready',
			value: {
				fullName: 'Ada Lovelace',
				primaryEmail: { address: 'ada@example.org' },
			},
		});
	});
});
