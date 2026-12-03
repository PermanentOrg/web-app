import { Injectable } from '@angular/core';
import { ShareLink } from '../models/share-link';
import { ShareLinksApiService } from './share-links-api.service';

@Injectable({
	providedIn: 'root',
})
export class ShareLinksService {
	private _currentShareToken = '';
	private _shareLinks: ShareLink[] = undefined;
	private _shareLinksToken: string = undefined;

	constructor(private shareLinksApiService: ShareLinksApiService) {}

	public get currentShareToken() {
		return this._currentShareToken;
	}

	public set currentShareToken(token: string) {
		this._currentShareToken = token;
	}

	public async isUnlistedShare() {
		return await this.isUnlistedShareToken(this._currentShareToken);
	}

	public async isUnlistedShareToken(shareToken: string) {
		if (!shareToken) {
			return false;
		}
		if (!this._shareLinks || this._shareLinksToken !== shareToken) {
			this._shareLinks = await this.shareLinksApiService.getShareLinksByToken([
				shareToken,
			]);
			this._shareLinksToken = shareToken;
		}
		if (this._shareLinks && this._shareLinks.length) {
			return this._shareLinks[0].accessRestrictions === 'none';
		} else {
			return false;
		}
	}
}
