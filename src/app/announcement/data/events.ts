import { AnnouncementEvent } from '../models/announcement-event';

export const ANNOUNCEMENT_EVENTS: AnnouncementEvent[] = [
	{
		start: new Date('2026-12-16T00:00:00-06:00').getTime(),
		end: new Date('2027-01-31T23:59:59-05:00').getTime(),
		message:
			'<strong>We’ve made a big change to how dates work.</strong> <a href="https://permanent.zohodesk.com/portal/en/kb/articles/dates-whats-changing">See what’s changing and why</a>',
		featureFlag: 'edtf-date',
	},
	{
		start: new Date('2026-10-12T15:00:00-05:00').getTime(),
		end: new Date('2026-10-15T17:00:00-05:00').getTime(),
		message:
			'The Permanent.org platform will be temporarily unavailable on <strong>October 15th, 2026 from approximately 3-5pm Central Time</strong> while we perform routine maintenance. Thank you for your patience.',
	},
	{
		start: new Date().getTime(),
		end: new Date('2026-07-28T15:00:00-05:00').getTime(),
		message:
			'The Permanent.org platform will be temporarily unavailable on <strong>July 28th, 2026 from approximately 1-3pm Central Time</strong> while we perform routine maintenance. Thank you for your patience.',
	},
	{
		start: new Date('2025-01-29T00:00:00-07:00').getTime(),
		end: new Date('2025-01-31T03:00:00-07:00').getTime(),
		message:
			'The Permanent.org platform may be briefly unavailable on <strong>January 30th at 9:00 PM MST</strong> for routine maintenance. Thank you for your patience.',
	},
	{
		start: new Date('2023-01-31T20:00:00-05:00').getTime(),
		end: new Date('2023-02-15T23:59:00-05:00').getTime(),
		message:
			'Enter the <strong>2023 Share to Win! Giveaway</strong> for a chance to win prizes up to $450 in value. <a href="https://www.permanent.org/blog/sharetowin/">Click here for details.</a>',
	},
];
