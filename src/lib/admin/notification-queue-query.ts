import { NOTIFICATION_CHANNELS, type NotificationChannel } from '@/config/constants';
export const NOTIFICATION_QUEUE_STATES = ['queued', 'processing', 'sent', 'failed', 'cancelled'] as const;
export type NotificationQueueState = typeof NOTIFICATION_QUEUE_STATES[number];
export const NOTIFICATION_QUEUE_PAGE_SIZE = 25;
export const NOTIFICATION_QUEUE_MAX_PAGE = 10_000;
export type NotificationQueueQuery = { state?: NotificationQueueState; channel?: NotificationChannel; page: number };

/** A malformed supplied filter must never be widened to the unfiltered queue. */
export function parseNotificationQueueQuery(raw: Record<string, unknown>): NotificationQueueQuery | null {
    const state = NOTIFICATION_QUEUE_STATES.find(item => item === raw.state);
    const channel = NOTIFICATION_CHANNELS.find(item => item === raw.channel);
    if ((raw.state !== undefined && raw.state !== '' && !state)
        || (raw.channel !== undefined && raw.channel !== '' && !channel)) return null;
    const page = raw.page === undefined || raw.page === '' ? 1
        : typeof raw.page === 'string' && /^[1-9][0-9]{0,4}$/.test(raw.page) ? Number(raw.page) : NaN;
    if (!Number.isSafeInteger(page) || page > NOTIFICATION_QUEUE_MAX_PAGE) return null;
    return { state, channel, page };
}
