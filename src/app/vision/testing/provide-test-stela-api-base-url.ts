import { MockProvider } from 'ng-mocks';
import { LegacyEnvironmentService } from '../core/legacy/legacy-environment.service';

export const TEST_STELA_API_BASE_URL = 'https://stela.test/api/v2';

export function provideTestStelaApiBaseUrl() {
	return MockProvider(LegacyEnvironmentService, {
		readStelaApiBaseUrl: () => TEST_STELA_API_BASE_URL,
	});
}
