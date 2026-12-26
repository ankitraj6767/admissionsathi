import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { Lead } from '@/db/models/lead.model';
import type { NotificationDoc } from '@/db/models/system.model';

type Reminder = Pick<NotificationDoc, 'event' | 'audience' | 'channel' | 'actionUrl' | 'payload' | 'dedupeKey'>;

function exactDate(value: unknown): Date | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return null;
    const parsed = new Date(value);
    return Number.isFinite(parsed.getTime()) && parsed.toISOString() === value ? parsed : null;
}

/** Claimed staff alerts are not yet visible. Confirm the exact recorded
 * follow-up still belongs to this lead and has not been withdrawn or cleared.
 * Do not use scheduledFor: queue retry backoff changes that timestamp. */
export async function isCurrentLeadFollowUpReminder(notification: Reminder): Promise<boolean> {
    if (notification.event !== 'lead.follow_up_reminder' || notification.audience !== 'staff' || notification.channel !== 'in_app') return false;
    const id = typeof notification.actionUrl === 'string' ? /^\/admin\/leads\/([a-f0-9]{24})$/i.exec(notification.actionUrl)?.[1] : undefined;
    if (!id) return false;
    let raw = notification.payload?.followUpAt;
    // Original queue rows used an exact lead/time key, before the payload was
    // introduced. No fallback from a malformed provided timestamp.
    if (raw === undefined) {
        const prefix = 'lead-followup-' + id + '-';
        raw = typeof notification.dedupeKey === 'string' && notification.dedupeKey.startsWith(prefix)
            ? notification.dedupeKey.slice(prefix.length) : undefined;
    }
    const instant = exactDate(raw);
    if (!instant) return false;
    try {
        await connectToDatabase();
        return Boolean(await Lead.exists({ _id: id, isDeleted: { $ne: true }, ownerWithdrawnAt: { $exists: false }, followUpAt: instant })
            .maxTimeMS(4000).exec());
    } catch {
        // Existing worker retry path, rather than a false cancellation or a
        // staff alert with an unconfirmed current follow-up.
        throw new Error('Current lead follow-up could not be verified.');
    }
}
