import 'server-only';
import { Types, type PipelineStage } from 'mongoose';
import { connectToDatabase, mongoose } from '@/db/connect';
import '@/db/models';
import { AuditLog } from '@/db/models/system.model';
import { AuthorizationError } from '@/lib/auth/rbac';
import { EDITORIAL_ACTIONS, EDITORIAL_REVIEW_LIMIT, EDITORIAL_STATUSES, editorialObjectId, editorialRows, permittedEditorialFamilies,
    type EditorialQuery, type ReviewActor, type EditorialRow, type NarrowAuditRecord, type NarrowCurrentRecord } from '@/lib/admin/editorial-change-review';
import type { AdminResource } from '@/config/admin-resources';

const MAX_TIME_MS = 4000;
const allowedValue = (path: string, values: readonly string[]) => ({ $cond: [{ $in: [{ $ifNull: [path, ''] }, values] }, path, null] });
const boundedText = (path: string, size: number) => ({ $substrCP: [{ $convert: { input: path, to: 'string', onError: '', onNull: '' } }, 0, size] });

/** Only fixed public-resource action names and enum/numeric audit metadata leave Mongo. */
export function editorialAuditPipeline(resource: AdminResource, days: 7 | 30, now: Date): PipelineStage[] {
    return [
        { $match: { entity: resource.model, action: { $in: EDITORIAL_ACTIONS.map(action => resource.model + '.' + action) },
            createdAt: { $gte: new Date(now.getTime() - days * 86_400_000), $lte: now } } },
        { $sort: { createdAt: -1, _id: -1 } },
        { $limit: EDITORIAL_REVIEW_LIMIT + 1 },
        { $project: {
            _id: 1, action: allowedValue('$action', EDITORIAL_ACTIONS.map(action => resource.model + '.' + action)),
            createdAt: { $cond: [{ $eq: [{ $type: '$createdAt' }, 'date'] }, '$createdAt', null] }, outcome: allowedValue('$outcome', ['success', 'failure', 'denied']),
            entityId: { $cond: [{ $regexMatch: { input: { $cond: [{ $eq: [{ $type: '$entityId' }, 'string'] }, '$entityId', ''] }, regex: '^[a-fA-F0-9]{24}$' } }, '$entityId', null] },
            before: allowedValue('$previousValues.status', EDITORIAL_STATUSES),
            after: allowedValue('$newValues.status', EDITORIAL_STATUSES),
            selectedCount: { $cond: [{ $and: [{ $isNumber: '$newValues.ids' }, { $gte: ['$newValues.ids', 1] }, { $lte: ['$newValues.ids', 200] }] }, '$newValues.ids', null] },
        } },
    ];
}

export function editorialCurrentPipeline(resource: AdminResource, ids: string[]): PipelineStage[] {
    return [
        { $match: { _id: { $in: ids.slice(0, EDITORIAL_REVIEW_LIMIT).filter(id => editorialObjectId(id)).map(id => new Types.ObjectId(id)) } } },
        { $project: { _id: 1, title: boundedText('$' + resource.titleField, 240), status: allowedValue('$status', EDITORIAL_STATUSES), archived: { $eq: ['$isDeleted', true] } } },
        { $limit: EDITORIAL_REVIEW_LIMIT },
    ];
}

export type EditorialReport = { rows: EditorialRow[]; truncated: boolean; currentUnavailable: boolean };

export async function getEditorialChangeReview(actor: ReviewActor, query: EditorialQuery, now = new Date()): Promise<EditorialReport | null> {
    // Authorization is enforced in the service as well as the page.
    const resource = permittedEditorialFamilies(actor).find(item => item.key === query.family);
    if (!resource || (query.days !== 7 && query.days !== 30)) throw new AuthorizationError();
    let audits: NarrowAuditRecord[];
    try {
        await connectToDatabase();
        audits = await AuditLog.aggregate<NarrowAuditRecord>(editorialAuditPipeline(resource, query.days, now)).option({ maxTimeMS: MAX_TIME_MS }).exec();
    } catch { return null; }
    const ids = Array.from(new Set(audits.slice(0, EDITORIAL_REVIEW_LIMIT).map(row => editorialObjectId(row.entityId)).filter((id): id is string => id !== null)));
    let current: NarrowCurrentRecord[] = [];
    let currentUnavailable = false;
    if (ids.length) {
        try {
            const model = mongoose.models[resource.model];
            if (!model) throw new Error('Model unavailable');
            current = await model.aggregate<NarrowCurrentRecord>(editorialCurrentPipeline(resource, ids)).option({ maxTimeMS: MAX_TIME_MS }).exec();
        } catch { currentUnavailable = true; }
    }
    return { rows: editorialRows(resource, audits, current), truncated: audits.length > EDITORIAL_REVIEW_LIMIT, currentUnavailable };
}
