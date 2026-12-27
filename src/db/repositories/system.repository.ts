import 'server-only';
import { ConflictError } from '@/lib/action-helpers';
import type { FilterQuery, PipelineStage } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import {
    AiConversation,
    AnalyticsEvent,
    AuditLog,
    Comparison,
    EmailTemplate,
    Notification,
    SavedItem,
    SearchQuery,
    SearchSynonym,
    WhatsAppTemplate,
    type AiConversationDoc,
    type AnalyticsEventDoc,
    type AuditLogDoc,
    type ComparisonDoc,
    type EmailTemplateDoc,
    type NotificationDoc,
    type SavedItemDoc,
    type SearchQueryDoc,
    type SearchSynonymDoc,
    type WhatsAppTemplateDoc,
} from '@/db/models/system.model';
import { aggregateLean, countDocs, findLean, findOneLean, paginate } from './base.repository';
import type { Paginated } from '@/types/common';
import { aiConversationFilter, type AiConversationAccess } from '@/lib/ai-session-access';
import { activeComparisonShareFilter, comparisonShareRevocationFilter, type ComparisonShareLookup } from '@/lib/comparison-share-access';

/* ------------------------------ saved items ------------------------------ */

export async function listSavedItemsForUser(
    userId: string,
    options: { limit?: number; entityType?: string } = {},
): Promise<SavedItemDoc[]> {
    return findLean<SavedItemDoc>(
        SavedItem,
        {
            user: userId,
            ...(options.entityType ? { entityType: options.entityType } : {}),
        } as FilterQuery<SavedItemDoc>,
        { sort: { createdAt: -1, _id: -1 }, limit: Math.max(1, Math.min(500, Number.isFinite(options.limit) ? Math.floor(options.limit!) : 100)) },
    );
}

export async function countSavedItemsForUser(userId: string): Promise<number> {
    return countDocs<SavedItemDoc>(SavedItem, { user: userId } as FilterQuery<SavedItemDoc>);
}

export async function findSavedItem(
    userId: string,
    entityType: string,
    entityId: string,
): Promise<SavedItemDoc | null> {
    return findOneLean<SavedItemDoc>(SavedItem, {
        user: userId,
        entityType,
        entityId,
    } as FilterQuery<SavedItemDoc>);
}

export async function createSavedItem(input: {
    user: string;
    entityType: string;
    entityId: string;
    entityName: string;
    entitySlug: string;
    note?: string;
}): Promise<string> {
    await connectToDatabase();
    const created = await SavedItem.create(input);
    return String(created._id);
}

/** Idempotent insert-only save; never overwrites a user's existing note or
 * historical record. A duplicate first-write race is success only if the
 * exact owner/type/id row exists. */
export async function ensureSavedItem(input: {
    user: string; entityType: string; entityId: string; entityName: string; entitySlug: string; note?: string;
}): Promise<{ inserted: boolean }> {
    await connectToDatabase();
    const filter = { user: input.user, entityType: input.entityType, entityId: input.entityId };
    for (let attempt = 0; attempt < 2; attempt++) {
        const now = new Date();
        try {
            const result = await SavedItem.updateOne(filter, { $setOnInsert: { ...input, createdAt: now, updatedAt: now } },
                { upsert: true, runValidators: true, timestamps: false }).exec();
            if (!result.acknowledged || (!result.matchedCount && !result.upsertedCount)) throw new Error('Saved item write unconfirmed.');
            return { inserted: result.upsertedCount === 1 };
        } catch (error) {
            if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 11000) throw error;
            if (await SavedItem.exists(filter)) return { inserted: false };
        }
    }
    throw new Error('Saved item write unconfirmed.');
}

/** Actual deleted row, owner scoped and positively projected, for counter
 * adjustment only when a removal really occurred. */
export async function takeOwnedSavedItem(userId: string, id: string, protectProgress = false): Promise<{ entityType: string; entityId: SavedItemDoc['entityId'] } | null> {
    await connectToDatabase();
    const owner = { _id: id, user: userId };
    const guard = protectProgress ? { $or: [{ applicationProgress: { $exists: false } }, { 'applicationProgress.entries': { $size: 0 } }] } : {};
    const removed = await SavedItem.findOneAndDelete({ ...owner, ...guard }, { projection: { _id: 0, entityType: 1, entityId: 1 } })
        .lean<{ entityType: string; entityId: SavedItemDoc['entityId'] }>().exec();
    if (protectProgress && !removed && await SavedItem.exists(owner).maxTimeMS(4000).exec()) throw new ConflictError('Remove programme progress in Application readiness before removing the saved college.');
    return removed;
}

/** Deletes one saved row, scoped to its owner so a stolen id cannot delete another user's data. */
export async function deleteSavedItem(userId: string, id: string): Promise<boolean> {
    await connectToDatabase();
    const result = await SavedItem.deleteOne({ _id: id, user: userId }).exec();
    return result.deletedCount > 0;
}

export async function deleteSavedItemByEntity(
    userId: string,
    entityType: string,
    entityId: string,
    protectProgress = false,
): Promise<boolean> {
    await connectToDatabase();
    const owner = { user: userId, entityType, entityId };
    const guard = protectProgress ? { $or: [{ applicationProgress: { $exists: false } }, { 'applicationProgress.entries': { $size: 0 } }] } : {};
    const result = await SavedItem.deleteOne({ ...owner, ...guard }).exec();
    if (protectProgress && !result.deletedCount && await SavedItem.exists(owner).maxTimeMS(4000).exec()) throw new ConflictError('Remove programme progress in Application readiness before removing the saved college.');
    return result.deletedCount > 0;
}

export async function deleteAllSavedItemsForUser(userId: string): Promise<number> {
    await connectToDatabase();
    const result = await SavedItem.deleteMany({ user: userId }).exec();
    return result.deletedCount ?? 0;
}

/* ------------------------------ comparisons ------------------------------ */

/** Public read and optional analytics count in one exact active token query.
 * The positive projection cannot return owner, title, stored token, ObjectIds,
 * revocation proof or anonymous telemetry identifiers. */
export async function readPublicComparisonShare(lookup: ComparisonShareLookup): Promise<{ collegeSlugs: string[] } | null> {
    await connectToDatabase();
    return Comparison.findOneAndUpdate(
        activeComparisonShareFilter(lookup), { $inc: { viewCount: 1 } },
        { new: true, projection: { _id: 0, collegeSlugs: 1 }, timestamps: false },
    ).lean<{ collegeSlugs: string[] }>().exec();
}

/** Insert only. A duplicate share ID is retried by the caller with fresh
 * entropy, never used to replace any existing record or ownership. */
export async function createComparisonShare(input: {
    shareId: string;
    user?: string;
    colleges: unknown[];
    collegeSlugs: string[];
    title?: string;
    shareExpiresAt: Date;
    guestRevocationHash?: string;
}): Promise<void> {
    await connectToDatabase();
    await Comparison.create(input);
}

export async function revokePublicComparisonShare(input: { token: string; userId?: string; guestProof?: string }): Promise<boolean> {
    const filter = comparisonShareRevocationFilter(input);
    if (!filter) return false;
    await connectToDatabase();
    const result = await Comparison.updateOne(filter, { $set: { shareRevokedAt: new Date() } }).exec();
    return result.acknowledged && result.modifiedCount === 1;
}

export async function listComparisonsForUser(
    userId: string,
    limit = 20,
): Promise<Pick<ComparisonDoc, '_id' | 'title' | 'collegeSlugs' | 'createdAt' | 'updatedAt'>[]> {
    return findLean<ComparisonDoc>(
        Comparison,
        { user: userId } as FilterQuery<ComparisonDoc>,
        { sort: { createdAt: -1, _id: -1 }, limit: Math.max(1, Math.min(100, Number.isFinite(limit) ? Math.floor(limit) : 20)),
            projection: { _id: 1, title: 1, collegeSlugs: 1, createdAt: 1, updatedAt: 1 } },
    );
}

/* ----------------------------- notifications ----------------------------- */

export async function paginateNotifications(args: {
    filter: FilterQuery<NotificationDoc>;
    page: number;
    pageSize: number;
}): Promise<Paginated<NotificationDoc>> {
    return paginate<NotificationDoc>(Notification, { ...args, sort: { createdAt: -1 } });
}

export async function notificationStateCounts(): Promise<{ _id: string; count: number }[]> {
    return aggregateLean<{ _id: string; count: number }>(Notification, [
        { $group: { _id: '$state', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ]);
}

/** The student inbox does not need queued destinations, payloads, dedupe
 * keys, provider receipts, or internal failure/debug information. */
export type UserInboxNotification = Pick<NotificationDoc, '_id' | 'title' | 'body' | 'actionUrl' | 'readAt' | 'createdAt'>;

export async function listNotificationsForUser(
    userId: string,
    limit = 30,
): Promise<UserInboxNotification[]> {
    const boundedLimit = Number.isFinite(limit) ? Math.max(1, Math.min(100, Math.floor(limit))) : 30;
    return findLean<NotificationDoc>(
        Notification,
        { user: userId, audience: 'user', channel: 'in_app', state: 'sent' } as FilterQuery<NotificationDoc>,
        {
            sort: { createdAt: -1, _id: -1 },
            limit: boundedLimit,
            projection: { _id: 1, title: 1, body: 1, actionUrl: 1, readAt: 1, createdAt: 1 },
        },
    );
}

export async function countUnreadNotifications(userId: string): Promise<number> {
    return countDocs<NotificationDoc>(Notification, {
        user: userId,
        audience: 'user',
        channel: 'in_app',
        state: 'sent',
        readAt: null,
    } as FilterQuery<NotificationDoc>);
}

export async function markNotificationsRead(userId: string, ids?: string[]): Promise<number> {
    // Explicit empty selection means no rows, not every unread row. Undefined
    // remains the intentional internal mark-all operation.
    if (ids?.length === 0) return 0;
    await connectToDatabase();
    const result = await Notification.updateMany(
        {
            user: userId,
            audience: 'user',
            channel: 'in_app',
            state: 'sent',
            readAt: null,
            ...(ids !== undefined ? { _id: { $in: ids } } : {}),
        },
        { $set: { readAt: new Date() } },
    ).exec();
    return result.modifiedCount ?? 0;
}

export async function createNotification(input: Record<string, unknown>): Promise<string | null> {
    await connectToDatabase();
    try {
        const created = await Notification.create(input);
        return String(created._id);
    } catch (error) {
        // Duplicate dedupeKey means the same message is already queued — not an error.
        if (error instanceof Error && error.message.includes('E11000')) return null;
        throw error;
    }
}

/**
 * Claims a batch of due notifications for the background worker.
 *
 * Rows are moved to `processing` and their attempt counter incremented before
 * they are handed out, so a second worker run cannot pick up the same message.
 * `attempts` in the returned rows is the persisted (incremented) value, which is
 * what the caller compares against the retry ceiling.
 */
export async function claimDueNotifications(
    limit: number,
    maxAttempts = 4,
): Promise<NotificationDoc[]> {
    await connectToDatabase();
    const due: NotificationDoc[] = [];
    for (let index = 0; index < Math.max(0, Math.min(limit, 100)); index += 1) {
        const row = await Notification.findOneAndUpdate(
            { state: 'queued', scheduledFor: { $lte: new Date() }, attempts: { $lt: maxAttempts } },
            { $set: { state: 'processing' }, $inc: { attempts: 1 } },
            { sort: { scheduledFor: 1, _id: 1 }, new: true },
        ).lean<NotificationDoc>().exec();
        if (!row) break;
        due.push(row);
    }
    return due;
}

export async function markNotificationSent(id: unknown, providerReceiptId?: string, displayCopy?: { title: string; body: string; actionUrl?: string }): Promise<void> {
    await connectToDatabase();
    const result = await Notification.updateOne(
        { _id: id, state: 'processing' },
        { $set: { state: 'sent', sentAt: new Date(), ...(providerReceiptId ? { providerReceiptId: providerReceiptId.slice(0, 200) } : {}), ...(displayCopy ?? {}) }, $unset: { lastError: 1 } },
    ).exec();
    if ((providerReceiptId || displayCopy) && result.matchedCount !== 1) throw new Error('Appointment delivery state was not recorded');
}

/**
 * Records a delivery failure. `retryAt` re-schedules the row (the worker uses an
 * exponential backoff); without it the row keeps its current schedule.
 */
export async function markNotificationFailed(
    id: unknown,
    message: string | undefined,
    retry: boolean,
    retryAt?: Date,
): Promise<void> {
    await connectToDatabase();
    await Notification.updateOne(
        { _id: id, state: 'processing' },
        {
            $set: {
                state: retry ? 'queued' : 'failed',
                lastError: message?.slice(0, 1000),
                ...(retryAt ? { scheduledFor: retryAt } : {}),
            },
        },
    ).exec();
}

/** Keep the suppressed row for operator history; it must not be retried. */
export async function markNotificationCancelled(id: unknown, reason: string): Promise<void> {
    await connectToDatabase();
    await Notification.updateOne(
        { _id: id, state: 'processing' },
        { $set: { state: 'cancelled', lastError: reason.slice(0, 1000) } },
    ).exec();
}

/**
 * Marks one in-app notification read for its owner.
 * Scoped by user id so a guessed notification id cannot touch another account.
 */
export async function markNotificationReadForUser(
    userId: string,
    notificationId: string,
): Promise<void> {
    await connectToDatabase();
    await Notification.updateOne(
        // Null matches legacy explicit null and missing readAt; atomic filter
        // preserves the first read timestamp under duplicate or racing requests.
        { _id: notificationId, user: userId, audience: 'user', channel: 'in_app', state: 'sent', readAt: null },
        { $set: { readAt: new Date() } },
    ).exec();
}

/* -------------------------------- templates ------------------------------- */

export async function findEmailTemplate(key: string): Promise<EmailTemplateDoc | null> {
    return findOneLean<EmailTemplateDoc>(EmailTemplate, { key, status: 'active' });
}

export async function findWhatsAppTemplate(key: string): Promise<WhatsAppTemplateDoc | null> {
    return findOneLean<WhatsAppTemplateDoc>(WhatsAppTemplate, { key, status: 'active' });
}

/* -------------------------------- audit log ------------------------------- */

export async function createAuditLog(input: Record<string, unknown>): Promise<void> {
    await connectToDatabase();
    await AuditLog.create(input);
}

/** Staff audit reads never retrieve unscoped labels, user agents or raw mixed
 * payloads. Caller supplies a fixed positive Mongo projection from the policy. */
export async function paginateAuditLogs(args: {
    filter: FilterQuery<AuditLogDoc>;
    page: number;
    pageSize: number;
    projection: PipelineStage.Project['$project'];
}): Promise<Paginated<Record<string, unknown>>> {
    await connectToDatabase();
    const page = Math.max(1, Math.min(10_000, Math.floor(args.page) || 1));
    const pageSize = Math.max(1, Math.min(30, Math.floor(args.pageSize) || 30));
    const [items,total] = await Promise.all([
        AuditLog.aggregate<Record<string,unknown>>([
            { $match: args.filter }, { $sort: { createdAt: -1, _id: -1 } },
            { $skip: (page-1)*pageSize }, { $limit: pageSize }, { $project: args.projection },
        ]).option({maxTimeMS: 8_000}).exec(),
        AuditLog.countDocuments(args.filter).maxTimeMS(8_000).exec(),
    ]);
    const totalPages=Math.max(1,Math.ceil(total/pageSize));
    return {items,total,page,pageSize,totalPages,hasNext:page<totalPages,hasPrev:page>1};
}

export async function listAuditLogsForEntity(
    entity: string,
    entityId: string,
    limit: number,
    projection: PipelineStage.Project['$project'],
): Promise<Record<string, unknown>[]> {
    await connectToDatabase();
    return AuditLog.aggregate<Record<string,unknown>>([
        { $match: { entity, entityId } }, { $sort: { createdAt: -1, _id: -1 } },
        { $limit: Math.max(1,Math.min(30,Math.floor(limit)||20)) }, { $project: projection },
    ]).option({maxTimeMS: 8_000}).exec();
}

/* ----------------------------- analytics events --------------------------- */

export async function createAnalyticsEvents(rows: Record<string, unknown>[]): Promise<void> {
    if (rows.length === 0) return;
    await connectToDatabase();
    await AnalyticsEvent.insertMany(rows, { ordered: false });
}

/** Single event write, used by the fire-and-forget tracker. */
export async function createAnalyticsEvent(values: Record<string, unknown>): Promise<void> {
    await connectToDatabase();
    await AnalyticsEvent.create(values);
}

export async function aggregateAnalytics<T>(pipeline: PipelineStage[]): Promise<T[]> {
    return aggregateLean<T>(AnalyticsEvent, pipeline);
}

export async function countAnalyticsEvents(
    filter: FilterQuery<AnalyticsEventDoc> = {},
): Promise<number> {
    return countDocs<AnalyticsEventDoc>(AnalyticsEvent, filter);
}

/* ------------------------------ search queries ---------------------------- */

export async function createSearchQuery(input: Record<string, unknown>): Promise<void> {
    await connectToDatabase();
    await SearchQuery.create(input);
}

export async function createSearchQueries(rows: Record<string, unknown>[]): Promise<void> {
    if (!rows.length) return;
    await connectToDatabase();
    await SearchQuery.insertMany(rows, { ordered: false });
}

export type RecentSearchSummary = Pick<SearchQueryDoc, '_id' | 'term' | 'resultCount' | 'zeroResults' | 'createdAt'>;
export async function listRecentSearchQueries(limit = 20): Promise<RecentSearchSummary[]> {
    // The admin service buckets the term using its exact allowlist. Do not
    // retrieve user/anonymous IDs, click URLs or other raw analytics metadata.
    return findLean<SearchQueryDoc>(SearchQuery, {}, { sort: { createdAt: -1 }, limit,
        projection: { _id: 1, term: 1, resultCount: 1, zeroResults: 1, createdAt: 1 } });
}

export async function aggregateSearchQueries<T>(pipeline: PipelineStage[]): Promise<T[]> {
    return aggregateLean<T>(SearchQuery, pipeline);
}

export async function countSearchQueries(
    filter: FilterQuery<SearchQueryDoc> = {},
): Promise<number> {
    return countDocs<SearchQueryDoc>(SearchQuery, filter);
}

/**
 * Active synonym rules that mention a term, either as the canonical term or as
 * one of its synonyms. Drives query expansion and promoted search results.
 */
export async function findSynonymsForTerm(term: string, limit = 5): Promise<SearchSynonymDoc[]> {
    return findLean<SearchSynonymDoc>(
        SearchSynonym,
        { status: 'active', $or: [{ term }, { synonyms: term }] },
        { limit, sort: { displayOrder: 1, _id: 1 } },
    );
}

/**
 * Terms searched most often in a window, excluding ones that found nothing —
 * they are shown as suggestions, so they have to lead somewhere.
 */
export async function listTrendingSearchTerms(
    since: Date,
    limit: number,
): Promise<{ _id: string; count: number }[]> {
    return aggregateSearchQueries<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: since }, zeroResults: false } },
        { $group: { _id: '$normalizedTerm', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
    ]);
}

/** Public active rules only; no visitor search logs, user IDs or audit fields. */
export async function listSearchSynonymCandidates(limit: number): Promise<SearchSynonymDoc[]> {
    return findLean<SearchSynonymDoc>(
        SearchSynonym,
        { status: 'active' },
        { limit, sort: { displayOrder: 1, _id: 1 }, projection: {
            term: 1, synonyms: 1, promotedEntityType: 1, promotedLabel: 1, promotedUrl: 1,
        } },
    );
}

export async function listActiveSynonyms(limit = 200): Promise<SearchSynonymDoc[]> {
    return findLean<SearchSynonymDoc>(
        SearchSynonym,
        { status: 'active' },
        { sort: { term: 1 }, limit },
    );
}

export type SearchSynonymSummary = Pick<SearchSynonymDoc, '_id' | 'term' | 'synonyms' | 'promotedLabel' | 'promotedUrl'>;
export async function listAllSynonyms(limit = 50): Promise<SearchSynonymSummary[]> {
    // Include all rule statuses as before, but no audit or unrelated IDs.
    return findLean<SearchSynonymDoc>(SearchSynonym, {}, { sort: { term: 1 }, limit,
        projection: { _id: 1, term: 1, synonyms: 1, promotedLabel: 1, promotedUrl: 1 } });
}

/* ---------------------------- ai conversations ---------------------------- */

/** Atomically append only to the capability-bound actor's exact conversation.
 * The unique sessionId index protects concurrent first writes. If a concurrent
 * insert loses that race, retry once without upsert and with the same scope:
 * same-owner continuation succeeds; any foreign/legacy row fails closed.
 * Never accept mutable caller-provided identity or metadata fields. */
export async function appendAiMessages(
    access: AiConversationAccess,
    messages: Record<string, unknown>[],
    meta: { provider: string; model: string },
): Promise<boolean> {
    await connectToDatabase();
    const filter = aiConversationFilter(access);
    const update = {
        $push: { messages: { $each: messages } },
        $set: { provider: meta.provider, model: meta.model },
        $setOnInsert: filter,
    };
    try {
        const result = await AiConversation.updateOne(
            filter, update, { upsert: true, runValidators: true },
        ).exec();
        return result.acknowledged && (result.matchedCount === 1 || result.upsertedCount === 1);
    } catch (error) {
        if (!error || typeof error !== 'object' || !('code' in error) || error.code !== 11000) throw error;
        const result = await AiConversation.updateOne(
            filter, { $push: update.$push, $set: update.$set }, { runValidators: true },
        ).exec();
        return result.acknowledged && result.matchedCount === 1;
    }
}

/** Match only an explicit BSON boolean true. A normal query equality would
 * also accept legacy/malformed arrays containing true. Do not infer consent. */
const explicitAiReportingConsent = { $expr: { $eq: ['$consentGiven', true] } };

const aiReportingMessages = { $cond: [{ $isArray: '$messages' }, '$messages', []] };

export type AiConversationReportingRow = Pick<AiConversationDoc,
    '_id' | 'sessionId' | 'user' | 'anonymousId' | 'provider' | 'model' |
    'handedOffToCounsellor' | 'createdAt' | 'updatedAt'> & {
    turns: number;
    firstQuestion?: string;
    lastAnswer?: string;
    flagged: boolean;
    sourceCount: number;
};

/** Only the two displayed excerpts, counts and label fields leave MongoDB.
 * Intermediate turns, source URLs, token totals and lead references never do.
 * Keep selected content intact for exact Unicode truncation/HTML stripping in JS. */
export async function listRecentAiConversations(limit = 25): Promise<AiConversationReportingRow[]> {
    await connectToDatabase();
    const boundedLimit = Number.isFinite(limit) ? Math.max(1, Math.min(25, Math.floor(limit))) : 25;
    return AiConversation.aggregate<AiConversationReportingRow>([
        { $match: explicitAiReportingConsent },
        { $sort: { updatedAt: -1 } },
        { $limit: boundedLimit },
        { $project: {
            _id: 1, sessionId: 1, user: 1, anonymousId: 1, provider: 1, model: 1,
            handedOffToCounsellor: 1, createdAt: 1, updatedAt: 1,
            messages: aiReportingMessages,
        } },
        { $project: {
            _id: 1, sessionId: 1, user: 1, anonymousId: 1, provider: 1, model: 1,
            handedOffToCounsellor: 1, createdAt: 1, updatedAt: 1,
            turns: { $size: '$messages' },
            flagged: { $anyElementTrue: [{ $map: {
                input: '$messages', as: 'message', in: '$$message.flagged',
            } }] },
            firstUser: { $arrayElemAt: [{ $filter: {
                input: '$messages', as: 'message', cond: { $eq: ['$$message.role', 'user'] },
            } }, 0] },
            lastAssistant: { $arrayElemAt: [{ $filter: {
                input: '$messages', as: 'message', cond: { $eq: ['$$message.role', 'assistant'] },
            } }, -1] },
        } },
        { $project: {
            _id: 1, sessionId: 1, user: 1, anonymousId: 1, provider: 1, model: 1,
            handedOffToCounsellor: 1, createdAt: 1, updatedAt: 1, turns: 1, flagged: 1,
            firstQuestion: '$firstUser.content',
            lastAnswer: '$lastAssistant.content',
            sourceCount: { $cond: [{ $isArray: '$lastAssistant.sources' }, { $size: '$lastAssistant.sources' }, 0] },
        } },
    ]).option({ maxTimeMS: 8_000 }).exec();
}

/** Total messages across explicitly opted-in conversations only. */
export async function aggregateAiConversationTurns(): Promise<number> {
    const rows = await aggregateLean<{ total: number }>(AiConversation, [
        { $match: explicitAiReportingConsent },
        { $project: { count: { $size: aiReportingMessages } } },
        { $group: { _id: null, total: { $sum: '$count' } } },
    ]);
    return rows[0]?.total ?? 0;
}

export async function countAiConversations(
    filter: FilterQuery<AiConversationDoc> = {},
): Promise<number> {
    return countDocs<AiConversationDoc>(AiConversation, { $and: [explicitAiReportingConsent, filter] });
}
