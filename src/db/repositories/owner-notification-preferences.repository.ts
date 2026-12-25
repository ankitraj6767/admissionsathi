import 'server-only';
import { User, type UserDoc } from '@/db/models/user.model';
import { connectToDatabase } from '@/db/connect';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import type { NotificationPreferencesInput } from '@/schemas/auth.schema';

export type StoredNotificationPreferences = {
    notificationPreferences?: Partial<UserDoc['notificationPreferences']>;
    consent?: Pick<UserDoc['consent'], 'marketingOptIn'>;
};

const ownerFilter = (id: string) => ({ _id: id, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() });
const topics = ['examAlerts', 'admissionAlerts', 'savedCollegeUpdates', 'marketing'] as const;

/** Strict current owner snapshot; missing/failed read is not a permission to
 * opt into notifications or overwrite a newer stored choice. */
export async function readOwnerNotificationPreferences(id: string): Promise<StoredNotificationPreferences | null> {
    try {
        await connectToDatabase();
        return await User.findOne(ownerFilter(id), {
            _id: 0, 'notificationPreferences.channels': 1, 'notificationPreferences.examAlerts': 1,
            'notificationPreferences.admissionAlerts': 1, 'notificationPreferences.savedCollegeUpdates': 1,
            'notificationPreferences.marketing': 1, 'consent.marketingOptIn': 1,
        }).maxTimeMS(4000).lean<StoredNotificationPreferences>().exec();
    } catch { throw new Error('Current notification preferences could not be read.'); }
}

/** Exact stored preference values and live owner CAS; preserve unrelated
 * preferences and consent/terms metadata. Revoking all optional notifications
 * is allowed and not interpreted as ending requested services. */
export async function updateOwnerNotificationPreferences(id: string, previous: StoredNotificationPreferences, next: NotificationPreferencesInput): Promise<boolean> {
    try {
        await connectToDatabase();
        const prior = previous.notificationPreferences;
        const filter = { ...ownerFilter(id), 'notificationPreferences.channels': prior?.channels ?? null,
            ...Object.fromEntries(topics.map(key => [`notificationPreferences.${key}`, prior?.[key] ?? null])),
            'consent.marketingOptIn': previous.consent?.marketingOptIn ?? null,
        };
        const set = { 'notificationPreferences.channels': next.channels,
            ...Object.fromEntries(topics.map(key => [`notificationPreferences.${key}`, next[key]])),
            'consent.marketingOptIn': next.marketing,
        };
        const result = await User.updateOne(filter, { $set: set }, { runValidators: true }).exec();
        return result.matchedCount === 1;
    } catch { throw new Error('Notification preference save could not be confirmed.'); }
}
