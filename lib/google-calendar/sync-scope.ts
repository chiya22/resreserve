export const GOOGLE_CALENDAR_SYNC_SCOPES = ["all", "upcoming"] as const;

export type GoogleCalendarSyncScope = (typeof GOOGLE_CALENDAR_SYNC_SCOPES)[number];
