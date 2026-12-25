import type { NotificationDoc } from '@/db/models/system.model';
import type { UserDoc } from '@/db/models/user.model';

type DeliveryRow = Pick<NotificationDoc, 'event' | 'audience' | 'channel' | 'user' | 'payload'>;
export type DeliveryAccount = Pick<UserDoc, 'email' | 'emailVerified' | 'phone' | 'phoneVerified' | 'notificationPreferences' | 'consent'>;

const staffEvents = new Set(['lead.new_internal', 'lead.assigned', 'lead.follow_up_reminder', 'contact.new_internal']);
const serviceEvents = new Map<string, readonly string[]>([
    // Legacy generic reset rows contained old raw links. New recovery has a
    // private, account-bound outbox and never uses this generic event.
    ['account.welcome', ['email']],
    ['contact.acknowledgement', ['email']],
    ['lead.acknowledgement', ['email', 'whatsapp']],
    ['booking.requested', ['email', 'whatsapp']],
    ['booking.confirmed', ['email', 'in_app']],
    ['booking.rescheduled', ['email', 'in_app']],
    ['booking.reminder', ['email', 'in_app']],
    ['booking.cancelled', ['email', 'whatsapp']],
]);
const optionalEvents = new Map<string, keyof Omit<UserDoc['notificationPreferences'], 'channels'>>([
    ['exam.alert', 'examAlerts'],
    ['admission.alert', 'admissionAlerts'],
    ['college.saved_update', 'savedCollegeUpdates'],
    ['marketing.update', 'marketing'],
]);

type Decision = { allowed: true; to?: string } | { allowed: false; reason: string };
const deny = (reason: string): Decision => ({ allowed: false, reason });

/**
 * Exact event and channel allowlists. Unknown rows are never dispatched by
 * default. Optional external notifications require a current verified contact
 * and live account settings; never use a caller-provided destination override.
 * Requested service receipts and security notices are separate from optional updates.
 */
export function notificationDeliveryDecision(row: DeliveryRow, account: DeliveryAccount | null): Decision {
    const { event, audience, channel, user } = row;
    const explicitTo = row.payload?.to;
    const address = typeof explicitTo === 'string' ? explicitTo.trim() : undefined;

    if (audience === 'staff') {
        return !user && channel === 'in_app' && staffEvents.has(event)
            ? { allowed: true }
            : deny('Unrecognised staff notification');
    }
    if (user && !account) return deny('Account unavailable');

    if (serviceEvents.get(event)?.includes(channel)) {
        if (channel === 'in_app') return user ? { allowed: true } : deny('No account');
        const current = channel === 'email' ? account?.email : account?.phone;
        if (user && address && address !== current) return deny('Queued service contact no longer matches account');
        const to = user ? current : address;
        return to ? { allowed: true, to } : deny('No service destination');
    }

    const preference = optionalEvents.get(event);
    if (!preference || audience !== 'user' || !user || !account) {
        return deny('No authorised optional notification audience or event');
    }
    const prefs = account.notificationPreferences;
    if (!prefs?.channels?.includes(channel) || prefs[preference] !== true) {
        return deny('Optional notification disabled by account preferences');
    }
    if (preference === 'marketing' && account.consent?.marketingOptIn !== true) {
        return deny('Marketing opt-in missing');
    }
    if (channel === 'in_app') return { allowed: true };
    const email = channel === 'email';
    if (!email && channel !== 'whatsapp' && channel !== 'sms') return deny('Unsupported channel');
    const verified = email ? account.emailVerified : account.phoneVerified;
    const to = email ? account.email : account.phone;
    if (!(verified instanceof Date) || !Number.isFinite(verified.getTime()) || !to) {
        return deny('Verified delivery contact required');
    }
    // Do not silently redirect a queued update for an old/unrelated address.
    if (address && address !== to) return deny('Queued destination differs from verified contact');
    return { allowed: true, to };
}
