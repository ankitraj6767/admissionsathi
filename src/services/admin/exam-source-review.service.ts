import 'server-only';
import { Types } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { Exam, ExamDate } from '@/db/models/exam.model';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import {
    compareExamSources, EXAM_SOURCE_ROWS, type ExamSourceReviewReport,
    type StoredExamIdentity, type StoredExamDateIdentity,
} from '@/lib/admin/exam-source-review';

const EXAM_LIMIT = 5000;
const DATE_LIMIT = 2000;
const MAX_TIME_MS = 4000;
const IDENTITY_ROW_MAX_BYTES = 16 * 1024;

type IdentityEnvelope = { row: StoredExamIdentity | null };

/** Optional request-time bounded read. Include archived/deleted identities,
 * exactly as the additive importer does, so they cannot be mistaken for new
 * insert candidates. No user/account/CRM collection or write is involved. */
export async function getExamSourceReview(actor: Pick<SessionActor, 'roles' | 'permissions'>): Promise<ExamSourceReviewReport | null> {
    if (!isStaff(actor) || !can(actor, 'exam.read')) throw new AuthorizationError();
    try {
        await connectToDatabase();
        const examIds = EXAM_SOURCE_ROWS.map(row => new Types.ObjectId(row.expectedExamId));
        const eventIds = EXAM_SOURCE_ROWS.flatMap(row => row.expectedEventIds.map(id => new Types.ObjectId(id)));
        const [identities, dates] = await Promise.all([
            // Aggregation deliberately does not apply the find soft-delete
            // plugin. Cap documents and projected bytes; fail closed rather
            // than classifying against any partial or oversized snapshot.
            Exam.aggregate<IdentityEnvelope>([
                { $sort: { _id: 1 } }, { $limit: EXAM_LIMIT + 1 },
                { $project: { _id: 1, name: 1, slug: 1, shortName: 1, 'slugHistory.slug': 1,
                    examYear: 1, conductingBody: 1, level: 1, category: 1, mode: 1, officialWebsite: 1, status: 1, isDeleted: 1 } },
                { $project: { _id: 0, row: { $cond: [{ $lte: [{ $bsonSize: '$$ROOT' }, IDENTITY_ROW_MAX_BYTES] }, '$$ROOT', null] } } },
            ]).option({ maxTimeMS: MAX_TIME_MS }).exec(),
            ExamDate.find({ $or: [{ exam: { $in: examIds } }, { _id: { $in: eventIds } }] })
                .select('_id exam').sort({ _id: 1 }).limit(DATE_LIMIT + 1).maxTimeMS(MAX_TIME_MS)
                .lean<StoredExamDateIdentity[]>().exec(),
        ]);
        if (identities.length > EXAM_LIMIT || dates.length > DATE_LIMIT || identities.some(value => !value.row)) return null;
        return compareExamSources(identities.map(value => value.row!), dates);
    } catch {
        return null;
    }
}
