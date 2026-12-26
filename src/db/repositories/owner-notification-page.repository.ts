import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { Notification } from '@/db/models/system.model';
import type { UserInboxNotification } from '@/db/repositories/system.repository';
import { INBOX_PAGE_SIZE, isInboxPage, type InboxView } from '@/lib/notification-inbox-pagination';

/** Exact signed-in inbox; no staff, email/SMS, pending or cancelled rows and no
 * delivery payloads, attempts, recipients, provider/debug fields. */
export async function readOwnerNotificationPage(userId: string, page: number, view: InboxView): Promise<{ items: UserInboxNotification[]; hasNext: boolean }> {
    if (typeof userId !== 'string' || !/^[a-f0-9]{24}$/i.test(userId) || !isInboxPage(page) || (view !== 'all' && view !== 'unread')) {
        throw new Error('Invalid inbox page scope');
    }
    await connectToDatabase();
    const rows = await Notification.find({
        user: userId, audience: 'user', channel: 'in_app', state: 'sent',
        ...(view === 'unread' ? { readAt: null } : {}),
    })
        .select('_id title body actionUrl readAt createdAt')
        .sort({ createdAt: -1, _id: -1 })
        .skip((page - 1) * INBOX_PAGE_SIZE).limit(INBOX_PAGE_SIZE + 1)
        .maxTimeMS(8_000).lean<UserInboxNotification[]>().exec();
    return { items: rows.slice(0, INBOX_PAGE_SIZE), hasNext: rows.length > INBOX_PAGE_SIZE };
}
