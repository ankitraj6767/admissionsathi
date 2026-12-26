import 'server-only';
import { connectToDatabase } from '@/db/connect';
import {
    compareNmcReferences, requireNmcReferenceReview, NMC_REFERENCE_COLLECTION,
    type NmcReviewActor, type NmcReviewReport,
} from '@/lib/admin/nmc-pg-reference-review';

const COLLEGE_LIMIT = 5000;
const REGISTRY_LIMIT = 250;
const ROW_BYTES = 16 * 1024;
const MAX_TIME_MS = 4000;
const envelope = { $project: { _id: 0, row: { $cond: [
    { $and: [{ $lte: [{ $bsonSize: '$$ROOT' }, ROW_BYTES] }, { $eq: [{ $ifNull: ['$__oversizedDraft', false] }, false] }] }, '$$ROOT', null,
] } } };
const draftFields = [
    '_id', 'kind', 'reviewState', 'issuer', 'sourceUrl', 'sourcePdfPage', 'sourceSerial', 'sourcePdfSha256',
    'reviewedMatrixSha256', 'reviewedProfileSha256', 'sourcePublishedOn', 'sourceReviewedOn', 'academicCycle',
    'sourceInstitutionCode', 'sourceInstitutionName', 'sourceProgrammeName', 'sourceCourseType',
    'approvedIntakeSnapshot', 'approvedIntakeAsOf', 'canonicalInstitutionSourceId', 'institutionReferenceCollegeId',
];
// Unexpected fields must cause exact mismatch, but we need only their existence,
// not the field names or values. Keep those server-side; the synthetic marker
// cannot equal a canonical draft. Preserve missing fields and BSON scalar types.
const draftProjection = { $project: {
    ...Object.fromEntries(draftFields.map(field => [field, 1])),
    __unexpectedDraftFields: { $cond: [{
        $gt: [{ $size: { $setDifference: [{ $map: { input: { $objectToArray: '$$ROOT' }, as: 'field', in: '$$field.k' } }, draftFields] } }, 0],
    }, true, '$$REMOVE'] },
    __oversizedDraft: { $cond: [{ $gt: [{ $bsonSize: '$$ROOT' }, ROW_BYTES] }, true, '$$REMOVE'] },
} };

/** Explicit optional diagnostic, not an importer snapshot or apply approval.
 * Native driver reads include every status and retain BSON types. Known draft
 * fields are compared server-only, with an extra-field existence marker.
 * Bounds fail closed rather than infer absence from partial data. */
export async function getNmcReferenceReview(actor: NmcReviewActor): Promise<NmcReviewReport | null> {
    requireNmcReferenceReview(actor);
    try {
        const connected = await connectToDatabase();
        const db = connected.connection.db;
        if (!db) return null;
        type Envelope = { row: Record<string, unknown> | null };
        const [colleges, registry] = await Promise.all([
            db.collection('colleges').aggregate<Envelope>([
                { $sort: { _id: 1 } }, { $limit: COLLEGE_LIMIT + 1 },
                { $project: { _id: 1, name: 1, cityName: 1, stateName: 1, ownership: 1, status: 1,
                    isDeleted: 1, 'contact.website': 1, dataSourceNote: 1 } },
                envelope,
            ], { maxTimeMS: MAX_TIME_MS }).toArray(),
            db.collection(NMC_REFERENCE_COLLECTION).aggregate<Envelope>([
                { $match: { _id: /^nmc-pg-2026-11-06:/ } },
                { $sort: { _id: 1 } }, { $limit: REGISTRY_LIMIT + 1 }, draftProjection, envelope,
            ], { maxTimeMS: MAX_TIME_MS }).toArray(),
        ]);
        if (colleges.length > COLLEGE_LIMIT || registry.length > REGISTRY_LIMIT ||
            colleges.some(value => !value.row) || registry.some(value => !value.row)) return null;
        return compareNmcReferences(
            colleges.map(value => value.row!) as Parameters<typeof compareNmcReferences>[0],
            registry.map(value => value.row!),
        );
    } catch {
        return null;
    }
}
