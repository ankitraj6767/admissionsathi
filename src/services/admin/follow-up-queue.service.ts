import 'server-only';
import type { PipelineStage } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { Lead } from '@/db/models/lead.model';
import { CounsellingBooking } from '@/db/models/counselling.model';
import { AuthorizationError } from '@/lib/auth/rbac';
import { LEAD_STATUSES, BOOKING_STATUSES, LEAD_PRIORITIES } from '@/config/constants';
import {
    FOLLOW_UP_LIMIT, FOLLOW_UP_REFERENCE_PATTERN, OPEN_BOOKING_STATUSES, OPEN_LEAD_STATUSES, followUpFilters, followUpRows, followUpWindows, permittedFollowUpScopes,
    type FollowUpQuery, type FollowUpActor, type FollowUpRow, type RawFollowUpRow,
} from '@/lib/admin/follow-up-queue';

const MAX_TIME_MS = 4000;
const allowed = (path: string, choices: readonly string[]) => ({ $cond: [{ $in: [{ $ifNull: [path, ''] }, choices] }, path, null] });
const date = (path: string) => ({ $cond: [{ $eq: [{ $type: path }, 'date'] }, path, null] });
const typeIs = (path: string, type: string) => ({ $eq: [{ $type: path }, type] });
export function followUpPipeline(query: FollowUpQuery, now: Date): PipelineStage[] {
    const lead = query.family === 'leads';
    const windows = followUpWindows(now);
    // Explicit date-due buckets may include a completed counselling session only
    // when it still has a recorded follow-up date. Closed leads are never active.
    const due = ['overdue', 'today', 'upcoming'].includes(query.filter);
    const assignmentField = lead ? 'assignedTo' : 'counsellor';
    const match: Record<string, unknown> = lead
        ? { isDeleted: { $ne: true }, status: { $in: OPEN_LEAD_STATUSES } }
        : { status: { $in: due ? [...OPEN_BOOKING_STATUSES, 'completed'] : OPEN_BOOKING_STATUSES } };
    let sort: Record<string, 1 | -1> = { followUpAt: 1, _id: 1 };
    switch (query.filter) {
        case 'overdue': match.followUpAt = { $type: 'date', $lt: windows.now }; break;
        case 'today': match.followUpAt = { $type: 'date', $gte: windows.now, $lt: windows.nextMidnight }; break;
        case 'upcoming': match.followUpAt = { $type: 'date', $gte: windows.nextMidnight, $lt: windows.nextWeekEnd }; break;
        case 'undated': match.$expr = { $ne: [{ $type: '$followUpAt' }, 'date'] }; sort = { createdAt: 1, _id: 1 }; break;
        case 'unassigned': match.$expr = { $ne: [{ $type: '$' + assignmentField }, 'objectId'] }; sort = { createdAt: 1, _id: 1 }; break;
        case 'requested': match.status = 'requested'; sort = { createdAt: 1, _id: 1 }; break;
        case 'appointment-past': match.status = { $in: ['confirmed', 'rescheduled'] }; match.scheduledAt = { $type: 'date', $lt: now }; sort = { scheduledAt: 1, _id: 1 }; break;
        case 'appointment-upcoming': match.status = { $in: ['confirmed', 'rescheduled'] }; match.scheduledAt = { $type: 'date', $gte: now, $lt: windows.appointmentWeekEnd }; sort = { scheduledAt: 1, _id: 1 }; break;
        case 'appointment-undated': match.status = { $in: ['confirmed', 'rescheduled'] }; match.$expr = { $ne: [{ $type: '$scheduledAt' }, 'date'] }; sort = { createdAt: 1, _id: 1 }; break;
    }
    if (due) match.$expr = typeIs('$followUpAt', 'date');
    if (query.filter === 'appointment-past' || query.filter === 'appointment-upcoming') match.$expr = typeIs('$scheduledAt', 'date');
    return [
        { $match: match }, { $sort: sort }, { $limit: FOLLOW_UP_LIMIT + 1 },
        { $project: {
            _id: 1,
            reference: { $cond: [{ $regexMatch: { input: { $cond: [typeIs('$reference', 'string'), '$reference', ''] }, regex: FOLLOW_UP_REFERENCE_PATTERN[query.family] } }, '$reference', null] },
            status: allowed('$status', lead ? LEAD_STATUSES : BOOKING_STATUSES),
            createdAt: date('$createdAt'), followUpAt: date('$followUpAt'),
            assigned: typeIs('$' + assignmentField, 'objectId'),
            ...(lead ? { priority: allowed('$priority', LEAD_PRIORITIES), duplicate: { $or: [{ $eq: ['$isDuplicate', true] }, typeIs('$duplicateOf', 'objectId')] }, consent: { $eq: ['$consent.given', true] } }
                : { scheduledAt: date('$scheduledAt') }),
        } },
    ];
}
export async function getFollowUpQueue(actor: FollowUpActor, query: FollowUpQuery, now = new Date()): Promise<{ rows: FollowUpRow[]; truncated: boolean } | null> {
    if (!permittedFollowUpScopes(actor).some(scope => scope.key === query.family) || !followUpFilters(query.family).some(f => f.key === query.filter)) throw new AuthorizationError();
    try {
        await connectToDatabase();
        const pipeline = followUpPipeline(query, now);
        const rows = await (query.family === 'leads'
            ? Lead.aggregate<RawFollowUpRow>(pipeline).option({ maxTimeMS: MAX_TIME_MS }).exec()
            : CounsellingBooking.aggregate<RawFollowUpRow>(pipeline).option({ maxTimeMS: MAX_TIME_MS }).exec());
        return { rows: followUpRows(query.family, rows), truncated: rows.length > FOLLOW_UP_LIMIT };
    } catch { return null; }
}
