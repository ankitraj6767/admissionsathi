import 'server-only';
import { createHash } from 'node:crypto';
import type { StoredNotificationPreferences } from '@/db/repositories/owner-notification-preferences.repository';
import type { NotificationPreferencesInput } from '@/schemas/auth.schema';

export function notificationPreferenceRevision(stored: StoredNotificationPreferences): string {
    const prefs = stored.notificationPreferences;
    return createHash('sha256').update(JSON.stringify([
        prefs?.channels ?? null, prefs?.examAlerts ?? null, prefs?.admissionAlerts ?? null,
        prefs?.savedCollegeUpdates ?? null, prefs?.marketing ?? null, stored.consent?.marketingOptIn ?? null,
    ])).digest('hex');
}

/** An older form without a revision may retain or narrow current permissions,
 * never turn a disabled channel/topic/marketing consent back on. */
export function enablesNewOptionalDelivery(stored: StoredNotificationPreferences, next: NotificationPreferencesInput): boolean {
    const prefs = stored.notificationPreferences;
    return next.channels.some(channel => !Array.isArray(prefs?.channels) || !prefs.channels.includes(channel))
        || (['examAlerts', 'admissionAlerts', 'savedCollegeUpdates'] as const).some(topic => next[topic] && prefs?.[topic] !== true)
        || (next.marketing && !(prefs?.marketing === true && stored.consent?.marketingOptIn === true));
}
