export interface AnnouncementEvent {
	start: number;
	end: number;
	message: string;
	featureFlag?: string;
}
