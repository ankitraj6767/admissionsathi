import 'server-only';
import { Types, type FilterQuery } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { Lead, LeadActivity, type LeadActivityDoc, type LeadDoc } from '@/db/models/lead.model';
import { escapeRegex } from '@/lib/utils';
import { mintIntakeReference } from '@/lib/intake-reference';
import { findLean, findOneLean, paginate } from './base.repository';
import type { Paginated } from '@/types/common';

export function normalizePhone(phone: string): string {
    const digits = phone.replace(/\D/g, '');
    return digits.slice(-10);
}

export async function generateLeadReference(): Promise<string> {
    return mintIntakeReference('AS');
}

export async function findLeadByIdempotencyKey(key: string): Promise<LeadDoc | null> {
    await connectToDatabase();
    return Lead.findOne({ idempotencyKey: key }).lean<LeadDoc>().exec();
}

/**
 * Duplicate detection: the same phone number within the window, across every
 * source. Matching on source as well would let one student raise a fresh
 * "new" lead from each form, which is exactly the noise counsellors flag.
 */
export async function findRecentDuplicate(
    phoneNormalized: string,
    windowHours = 24,
): Promise<LeadDoc | null> {
    await connectToDatabase();
    const since = new Date(Date.now() - windowHours * 3600 * 1000);
    return Lead.findOne({ phoneNormalized, createdAt: { $gte: since } })
        .sort({ createdAt: -1 })
        .lean<LeadDoc>()
        .exec();
}

export async function createLead(data: Partial<LeadDoc>): Promise<LeadDoc> {
    await connectToDatabase();
    const created = await Lead.create(data);
    return created.toObject() as LeadDoc;
}

export async function addLeadActivity(data: Partial<LeadActivityDoc>): Promise<void> {
    await connectToDatabase();
    await LeadActivity.create(data);
}

export async function listLeadActivities(leadId: string, limit = 50): Promise<LeadActivityDoc[]> {
    return findLean<LeadActivityDoc>(
        LeadActivity,
        { lead: leadId },
        { sort: { createdAt: -1 }, limit },
    );
}

export interface LeadQuery {
    q?: string;
    status?: string;
    priority?: string;
    source?: string;
    assignedTo?: string;
    from?: string;
    to?: string;
    page?: number;
    pageSize?: number;
}

export function buildLeadFilter(query: LeadQuery): FilterQuery<LeadDoc> {
    const filter: FilterQuery<LeadDoc> = {};
    if (query.q) {
        const rx = new RegExp(escapeRegex(query.q), 'i');
        filter.$or = [{ name: rx }, { phone: rx }, { email: rx }, { reference: rx }];
    }
    if (query.status) filter.status = query.status;
    if (query.priority) filter.priority = query.priority;
    if (query.source) filter.source = query.source;
    if (query.assignedTo) filter.assignedTo = query.assignedTo;
    if (query.from || query.to) {
        filter.createdAt = {
            ...(query.from ? { $gte: new Date(query.from) } : {}),
            ...(query.to ? { $lte: new Date(`${query.to}T23:59:59`) } : {}),
        };
    }
    return filter;
}

export async function listLeads(query: LeadQuery): Promise<Paginated<LeadDoc>> {
    return paginate<LeadDoc>(Lead, {
        filter: buildLeadFilter(query),
        page: query.page,
        pageSize: query.pageSize ?? 20,
        sort: { createdAt: -1 },
    });
}

/** The CRM board and table need a deliberately small subset of a lead. */
const ADMIN_LEAD_ROW_FIELDS = [
    '_id', 'reference', 'name', 'phone', 'cityName', 'courseInterestName',
    'collegeInterestName', 'source', 'status', 'priority', 'score',
    'assignedToName', 'followUpAt', 'ownerWithdrawnAt', 'isDuplicate', 'createdAt',
] as const;
export type AdminLeadRow = Pick<LeadDoc, (typeof ADMIN_LEAD_ROW_FIELDS)[number]>;

/**
 * Strict, bounded table read with only the fields displayed by CRM. Never send
 * internal consent data, tracking identifiers, notes, messages or unrelated
 * references to the browser just to render a table.
 */
export async function listAdminLeadRows(query: LeadQuery): Promise<Paginated<AdminLeadRow>> {
    await connectToDatabase();
    const page = Number.isFinite(query.page) ? Math.max(1, Math.min(10_000, Math.floor(query.page!))) : 1;
    const pageSize = Number.isFinite(query.pageSize) ? Math.max(1, Math.min(100, Math.floor(query.pageSize!))) : 25;
    const filter = { ...buildLeadFilter(query), isDeleted: { $ne: true } };
    const [items, total] = await Promise.all([
        Lead.find(filter).select(ADMIN_LEAD_ROW_FIELDS.join(' ')).sort({ createdAt: -1, _id: -1 })
            .skip((page - 1) * pageSize).limit(pageSize).maxTimeMS(8_000).lean<AdminLeadRow[]>().exec(),
        Lead.countDocuments(filter).maxTimeMS(8_000).exec(),
    ]);
    const totalPages = Math.max(1, Math.ceil(total / pageSize));
    return { items, total, page, pageSize, totalPages, hasNext: page < totalPages, hasPrev: page > 1 };
}

export async function getLeadById(id: string): Promise<LeadDoc | null> {
    await connectToDatabase();
    return Lead.findById(id).lean<LeadDoc>().exec();
}

/**
 * Applies a partial update to a lead.
 *
 * `unset` exists because `$set: { field: undefined }` is a no-op in MongoDB — it
 * silently leaves the old value in place. Clearing a counsellor assignment needs a
 * real `$unset`, so callers name the fields to remove.
 */
export async function updateLead(
    id: string,
    update: Partial<LeadDoc>,
    unset: (keyof LeadDoc)[] = [],
): Promise<LeadDoc | null> {
    await connectToDatabase();

    const operations: Record<string, unknown> = {};
    if (Object.keys(update).length > 0) operations.$set = update;
    if (unset.length > 0) {
        operations.$unset = Object.fromEntries(unset.map((field) => [field, '']));
    }
    if (Object.keys(operations).length === 0) return getLeadById(id);

    if (Object.hasOwn(update, 'ownerWithdrawnAt') || unset.includes('ownerWithdrawnAt')) throw new Error('Withdrawal marker is not editable.');
    return Lead.findOneAndUpdate({ _id: id, ownerWithdrawnAt: { $exists: false }, isDeleted: { $ne: true } }, operations, { new: true }).lean<LeadDoc>().exec();
}

export async function bulkUpdateLeads(ids: string[], update: Partial<LeadDoc>): Promise<string[]> {
    if (Object.hasOwn(update, 'ownerWithdrawnAt')) throw new Error('Withdrawal marker is not editable.');
    await connectToDatabase();
    const candidates = [...new Set(ids.filter(id => /^[a-f0-9]{24}$/i.test(id)).map(id => id.toLowerCase()))].slice(0, 200);
    const modified: string[] = [];
    // Exact conditional writes ensure a concurrent owner withdrawal cannot
    // be reopened. Return only real modified IDs for accurate activity rows.
    for (let i = 0; i < candidates.length; i += 10) {
        const outcomes = await Promise.all(candidates.slice(i, i + 10).map(async id => {
            const result = await Lead.updateOne({ _id: id, ownerWithdrawnAt: { $exists: false }, isDeleted: { $ne: true } }, { $set: update }).exec();
            return result.modifiedCount === 1 ? id : null;
        }));
        modified.push(...outcomes.filter((id): id is string => id !== null));
    }
    return modified;
}

/** One column of the CRM board: the newest leads in a single status. */
export interface LeadBoardColumn {
    status: string;
    total: number;
    items: AdminLeadRow[];
}

/**
 * Board data in one round trip. Keep only the newest N records inside each
 * status group rather than accumulating every lead into a giant array and
 * slicing after aggregation. MongoDB's $topN bounds memory per group while
 * the separate $sum preserves exact column totals.
 */
export async function leadBoardColumns(
    query: LeadQuery,
    perColumn = 25,
): Promise<LeadBoardColumn[]> {
    await connectToDatabase();
    // Mongoose does not cast IDs inside aggregate pipelines as find() does.
    // Keep the board's counsellor filter consistent with the table.
    if (query.assignedTo && !Types.ObjectId.isValid(query.assignedTo)) return [];
    const filter = { ...buildLeadFilter(query), ...(query.assignedTo ? { assignedTo: new Types.ObjectId(query.assignedTo) } : {}), isDeleted: { $ne: true } };
    const limit = Number.isFinite(perColumn) ? Math.max(1, Math.min(100, Math.floor(perColumn))) : 25;
    const output = Object.fromEntries(ADMIN_LEAD_ROW_FIELDS.map(field => [field, '$' + field]));
    const rows = await Lead.aggregate<{ _id: string; total: number; items: AdminLeadRow[] }>([
        { $match: filter },
        { $group: {
            _id: '$status',
            total: { $sum: 1 },
            items: { $topN: { n: limit, sortBy: { createdAt: -1, _id: -1 }, output } },
        } },
    ]).option({ maxTimeMS: 8_000 }).exec();

    return rows.map((row) => ({ status: row._id, total: row.total, items: row.items }));
}

/**
 * Rows for a CSV export. Hard-capped and projected — an export must never turn
 * into an unbounded scan, and the consent IP hash is operational data that has no
 * place in a spreadsheet.
 */
export async function listLeadsForExport(query: LeadQuery, limit = 5_001): Promise<LeadDoc[]> {
    await connectToDatabase();
    // Strict, direct read: findLean swallows outages and caps at 500 rows.
    // An extra sentinel row tells the service whether the export would be incomplete.
    return Lead.find({ ...buildLeadFilter(query), isDeleted: { $ne: true } })
        .sort({ createdAt: -1, _id: -1 })
        .limit(Math.max(1, Math.min(5_001, Math.floor(limit))))
        .select('reference name phone email stateName cityName courseInterestName collegeInterestName examInterestName source campaign status priority score assignedToName followUpAt ownerWithdrawnAt contactAttempts isDuplicate lostReason createdAt utm.source utm.medium')
        .maxTimeMS(8_000)
        .lean<LeadDoc[]>()
        .exec();
}

export async function leadCountsByStatus(): Promise<Record<string, number>> {
    await connectToDatabase();
    const rows = await Lead.aggregate<{ _id: string; count: number }>([
        { $match: { isDeleted: { $ne: true } } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
    ]).option({ maxTimeMS: 8_000 }).exec();
    return Object.fromEntries(rows.map((r) => [r._id, r.count]));
}

export async function leadCountsBySource(days = 30): Promise<{ source: string; count: number }[]> {
    await connectToDatabase();
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await Lead.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: since }, isDeleted: { $ne: true } } },
        { $group: { _id: '$source', count: { $sum: 1 } } },
        { $sort: { count: -1 } },
    ]).option({ maxTimeMS: 8_000 }).exec();
    return rows.map((r) => ({ source: r._id, count: r.count }));
}

/** Per-counsellor load and conversion, for the lead analytics panel. */
export async function leadCountsByCounsellor(
    limit = 12,
): Promise<{ counsellorName: string; total: number; converted: number }[]> {
    await connectToDatabase();
    const rows = await Lead.aggregate<{ _id: string | null; total: number; converted: number }>([
        { $match: { isDeleted: { $ne: true } } },
        {
            $group: {
                _id: '$assignedToName',
                total: { $sum: 1 },
                converted: { $sum: { $cond: [{ $eq: ['$status', 'converted'] }, 1, 0] } },
            },
        },
        { $sort: { total: -1 } },
        { $limit: limit },
    ]).option({ maxTimeMS: 8_000 }).exec();

    return rows.map((row) => ({
        counsellorName: row._id ?? 'Unassigned',
        total: row.total,
        converted: row.converted,
    }));
}

export async function leadTrend(days = 14): Promise<{ date: string; count: number }[]> {
    await connectToDatabase();
    const since = new Date(Date.now() - days * 86_400_000);
    const rows = await Lead.aggregate<{ _id: string; count: number }>([
        { $match: { createdAt: { $gte: since }, isDeleted: { $ne: true } } },
        {
            $group: {
                _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
                count: { $sum: 1 },
            },
        },
        { $sort: { _id: 1 } },
    ]).exec();
    return rows.map((r) => ({ date: r._id, count: r.count }));
}

export async function countLeads(filter: FilterQuery<LeadDoc> = {}): Promise<number> {
    await connectToDatabase();
    return Lead.countDocuments(filter).exec();
}

/**
 * Enquiries submitted with a given email, for the account data export.
 * Excludes the hashed IP and user agent — those are operational, not user data.
 */
export async function listLeadsForEmail(email: string, limit = 200): Promise<LeadDoc[]> {
    return findLean<LeadDoc>(Lead, { email: email.toLowerCase() } as FilterQuery<LeadDoc>, {
        sort: { createdAt: -1 },
        limit,
        projection: '-consent.ipHash -userAgent',
    });
}

/** Only enquiries directly associated with a verified session. Old or guest
 * rows are intentionally not claimed by a matching email string. */
export async function listLeadsForUser(userId: string, limit = 200): Promise<LeadDoc[]> {
    return findLean<LeadDoc>(Lead, { user: userId, isDeleted: { $ne: true } } as FilterQuery<LeadDoc>, {
        sort: { createdAt: -1 }, limit,
        projection: 'reference name phone email stateName cityName courseInterestName collegeInterestName examInterestName message preferredTimeLabel source status createdAt updatedAt',
    });
}

/** Existing newsletter signup for an email, used to keep subscribing idempotent. */
export async function findNewsletterSubscription(email: string): Promise<LeadDoc | null> {
    return findOneLean<LeadDoc>(
        Lead,
        { email: email.toLowerCase(), source: 'newsletter' } as FilterQuery<LeadDoc>,
        { projection: '_id' },
    );
}
