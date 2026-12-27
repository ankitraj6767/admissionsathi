import 'server-only';
import type { FilterQuery, PipelineStage } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { Notification, type NotificationDoc } from '@/db/models/system.model';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { NOTIFICATION_CHANNELS } from '@/config/constants';
import { NOTIFICATION_QUEUE_STATES, NOTIFICATION_QUEUE_PAGE_SIZE, parseNotificationQueueQuery, type NotificationQueueQuery, type NotificationQueueState } from '@/lib/admin/notification-queue-query';
import type { Paginated } from '@/types/common';

type QueueRow = Pick<NotificationDoc, '_id' | 'title' | 'body' | 'event' | 'attempts'> & {
    createdAt: Date | null;
    sentAt: Date | null;
    lastError: string;
    state: NotificationQueueState | 'unknown';
    channel: string;
    hasProviderReceipt: boolean;
};
type QueueStateCount = { _id: NotificationQueueState | null; count: number };
export type NotificationQueueReport =
    | { status: 'invalid' | 'unavailable' }
    | { status: 'ready'; query: NotificationQueueQuery; result: Paginated<QueueRow>; allTotal: number; counts: { _id: NotificationQueueState; count: number }[]; unknownCount: number };

/** Ordinary query equality may also match strings in legacy arrays.
 * Require exact scalar values but retain indexed predicates where available. */
export function adminNotificationQueueFilter(query: NotificationQueueQuery): FilterQuery<NotificationDoc> {
    const checks: object[] = [];
    const filter: FilterQuery<NotificationDoc> = {};
    if (query.state) { filter.state = query.state; checks.push({ $eq: ['$state', query.state] }); }
    if (query.channel) { filter.channel = query.channel; checks.push({ $eq: ['$channel', query.channel] }); }
    if (checks.length) filter.$expr = { $and: checks };
    return filter;
}

const knownState = { $in: ['$state', [...NOTIFICATION_QUEUE_STATES]] };
const knownChannel = { $in: ['$channel', [...NOTIFICATION_CHANNELS]] };
const stringValue = (field: string, fallback: string) => ({ $cond: [{ $eq: [{ $type: field }, 'string'] }, field, fallback] });
const dateValue = (field: string) => ({ $cond: [{ $eq: [{ $type: field }, 'date'] }, field, null] });

/** Only the displayed administrative view crosses the DB boundary. In
 * particular the receipt is reduced to presence within MongoDB, not cast to
 * plain JSON along with a raw provider ID or arbitrary notification payload. */
const queueProjection: PipelineStage.Project['$project'] = {
    _id: 1,
    state: { $cond: [knownState, '$state', 'unknown'] },
    channel: { $cond: [knownChannel, '$channel', 'unknown'] },
    title: stringValue('$title', 'Title unavailable'),
    body: stringValue('$body', ''),
    event: stringValue('$event', 'Event unavailable'),
    attempts: { $cond: [{ $isNumber: '$attempts' }, '$attempts', 0] },
    createdAt: dateValue('$createdAt'),
    sentAt: dateValue('$sentAt'),
    lastError: stringValue('$lastError', ''),
    hasProviderReceipt: {
        $cond: [
            { $eq: [{ $type: '$providerReceiptId' }, 'string'] },
            { $ne: [{ $trim: { input: '$providerReceiptId' } }, ''] },
            false,
        ],
    },
};

export async function getAdminNotificationQueue(actor: SessionActor, raw: Record<string, unknown>): Promise<NotificationQueueReport> {
    if (!isStaff(actor) || !can(actor, 'notification.manage')) throw new AuthorizationError();
    const query = parseNotificationQueueQuery(raw);
    if (!query) return { status: 'invalid' };
    const filter = adminNotificationQueueFilter(query);
    const filtered = Boolean(query.state || query.channel);
    try {
        await connectToDatabase();
        const [items, grouped, filteredCount] = await Promise.all([
            Notification.aggregate<QueueRow>([
                { $match: filter }, { $sort: { createdAt: -1, _id: -1 } },
                { $skip: (query.page - 1) * NOTIFICATION_QUEUE_PAGE_SIZE },
                { $limit: NOTIFICATION_QUEUE_PAGE_SIZE }, { $project: queueProjection },
            ]).option({ maxTimeMS: 8_000 }).exec(),
            Notification.aggregate<QueueStateCount>([
                // Unknown/malformed state values count towards All, but their
                // raw values never become labels or query-link destinations.
                { $group: { _id: { $cond: [knownState, '$state', null] }, count: { $sum: 1 } } },
                { $sort: { count: -1, _id: 1 } },
            ]).option({ maxTimeMS: 8_000 }).exec(),
            filtered ? Notification.countDocuments(filter).maxTimeMS(8_000).exec() : Promise.resolve(null),
        ]);
        const allTotal = grouped.reduce((sum, row) => sum + row.count, 0);
        const total = filteredCount ?? allTotal;
        const expected = Math.min(NOTIFICATION_QUEUE_PAGE_SIZE, Math.max(0, total - (query.page - 1) * NOTIFICATION_QUEUE_PAGE_SIZE));
        if (total > allTotal || items.length !== expected) return { status: 'unavailable' };
        const totalPages = Math.max(1, Math.ceil(total / NOTIFICATION_QUEUE_PAGE_SIZE));
        const counts = grouped.flatMap(row => row._id === null ? [] : [{ _id: row._id, count: row.count }]);
        const unknownCount = grouped.find(row => row._id === null)?.count ?? 0;
        return {
            status: 'ready', query, allTotal, counts, unknownCount,
            result: { items, total, page: query.page, pageSize: NOTIFICATION_QUEUE_PAGE_SIZE, totalPages, hasNext: query.page < totalPages, hasPrev: query.page > 1 },
        };
    } catch {
        return { status: 'unavailable' };
    }
}
