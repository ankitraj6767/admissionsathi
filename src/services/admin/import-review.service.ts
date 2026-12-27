import 'server-only';
import { Types } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { College, Ranking } from '@/db/models/college.model';
import { AuthorizationError, can, isStaff, type SessionActor } from '@/lib/auth/rbac';
import { classifyImportIdentity, expectedImportId, selectedCohort, type CollegeIdentity, type RankingIdentity, type ImportReviewRow } from '@/lib/admin/import-review';
import { createRankedCollegeCandidateIndex, createRankedRankingCandidateIndex } from '@/lib/admin/import-review-index';

const COLLEGE_LIMIT = 5000;
const RANKING_LIMIT = 5000;
const MAX_TIME_MS = 4000;

export interface ImportReviewReport {
    counts: Record<ImportReviewRow['state'], number>;
    rows: ImportReviewRow[];
}

/**
 * Scope all college statuses so existing archived/deleted identities cannot be mistaken for importable ones.
 * Full identity projection is needed to exactly reproduce the importer's JS case-fold comparisons.
 * Never use partially read inputs: exceed either explicit cap or timeout -> unavailable.
 */
export async function getImportReview(actor: Pick<SessionActor, 'roles' | 'permissions'>, cohortKey: string): Promise<ImportReviewReport | null> {
    if (!isStaff(actor) || !can(actor, 'college.read')) throw new AuthorizationError();
    const cohort = selectedCohort(cohortKey);
    const rows = cohort.institutions;
    try {
        await connectToDatabase();
        const colleges = await College.find({})
            .setOptions({ includeDeleted: true })
            .select('_id name slug cityName stateName status isDeleted dataSourceNote')
            .sort({ _id: 1 }).limit(COLLEGE_LIMIT + 1).maxTimeMS(MAX_TIME_MS).lean<CollegeIdentity[]>().exec();
        if (colleges.length > COLLEGE_LIMIT) return null;
        // Include rankings linked to all matched catalogue ids, exact name/year/category records,
        // and deterministic IDs even when another publisher/name occupies the expected _id.
        const selectColleges = createRankedCollegeCandidateIndex(colleges, rows);
        const candidates = rows.map(row => ({ row, colleges: selectColleges(row) }));
        const collegeIds = new Set<string>();
        for (const candidate of candidates) {
            for (const matched of classifyImportIdentity(candidate.row, candidate.colleges, []).matched) collegeIds.add(matched.id);
        }
        const rankingIds = rows.map(row => new Types.ObjectId(expectedImportId('ranking:' + row.sourceId + ':' + row.rankingYear)));
        const institutionIds = [...collegeIds].filter(Types.ObjectId.isValid).map(id => new Types.ObjectId(id));
        const rankings = await Ranking.find({
            $or: [
                { _id: { $in: rankingIds } },
                { publisher: 'NIRF', year: { $in: [...new Set(rows.map(row => row.rankingYear))] }, categoryName: { $in: [...new Set(rows.map(row => row.category))] },
                    $or: [{ collegeName: { $in: rows.map(row => row.name) } }, { college: { $in: institutionIds } }],
                },
            ],
        }).select('_id publisher year categoryName college collegeName rank score sourceUrl status')
            .sort({ _id: 1 }).limit(RANKING_LIMIT + 1).maxTimeMS(MAX_TIME_MS).lean<RankingIdentity[]>().exec();
        if (rankings.length > RANKING_LIMIT) return null;
        const selectRankings = createRankedRankingCandidateIndex(rankings);
        const reviewed = candidates.map(({ row, colleges }) => classifyImportIdentity(row, colleges, selectRankings(row, colleges)));
        const counts = { existing: 0, missing: 0, conflict: 0 };
        for (const row of reviewed) counts[row.state]++;
        return { counts, rows: reviewed };
    } catch {
        return null;
    }
}
