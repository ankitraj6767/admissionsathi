import { ANALYTICS_EVENTS } from '@/lib/analytics/events';

export function isShortlistAnalyticsEvent(name: string): boolean {
    return name === ANALYTICS_EVENTS.collegeCompare || name === ANALYTICS_EVENTS.collegeSave;
}
/** Count usage without emitting the actual public colleges in a user's private
 * selection or attaching account, browser, session or saved-record IDs. */
export function safeShortlistAnalyticsProperties(name: string, properties: Record<string, unknown> | undefined): Record<string, string | number> {
    if (name === ANALYTICS_EVENTS.collegeSave) return { type: 'college' };
    const count = properties?.count;
    return typeof count === 'number' && Number.isInteger(count) && count >= 1 && count <= 4 ? { count } : {};
}
