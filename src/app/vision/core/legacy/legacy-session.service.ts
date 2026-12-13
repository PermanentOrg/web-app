import { Injectable, inject } from '@angular/core';
import { AccountService } from '@shared/services/account/account.service';
import { AUTH_KEY } from '@shared/services/http-v2/http-v2.service';
import { StorageService } from '@shared/services/storage/storage.service';

@Injectable({ providedIn: 'root' })
export class LegacySessionService {
	private readonly accountService = inject(AccountService);
	private readonly storageService = inject(StorageService);

	public isLoggedIn(): boolean {
		return this.accountService.isLoggedIn();
	}

	public readAuthToken(): string | null {
		const storedAuthToken: string | null =
			this.storageService.local.get(AUTH_KEY);
		return storedAuthToken || null;
	}
}
