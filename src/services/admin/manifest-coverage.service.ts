import 'server-only';
import type { PipelineStage } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { College, Ranking } from '@/db/models/college.model';
import { buildManifestCoverage, requireManifestCoverage, type CoverageActor, type CoverageCollege, type CoverageRanking, type CoverageReport } from '@/lib/admin/manifest-coverage';

export const MANIFEST_SNAPSHOT_LIMIT = 5000;
const MAX_TIME_MS = 4000;
const MAX_ALIAS_COUNT = 100;
const typeString = (path: string) => ({ $eq: [{ $type: path }, 'string'] });
const text = (path: string, max: number) => ({ $cond: [typeString(path), { $substrCP: [path, 0, max] }, null] });
const long = (path: string, max: number) => ({ $cond: [typeString(path), { $gt: [{ $strLenCP: path }, max] }, false] });
const number = (path: string) => ({ $cond: [{ $isNumber: path }, path, null] });
const aliasArray = { $cond: [{ $isArray: '$aliases' }, '$aliases', []] };
const aliases = { $map: { input: { $slice: [aliasArray, MAX_ALIAS_COUNT] }, as: 'alias', in: text('$$alias', 512) } };
const aliasOverflow = { $or: [{ $gt: [{ $size: aliasArray }, MAX_ALIAS_COUNT] }, { $anyElementTrue: [{ $map: { input: { $slice: [aliasArray, MAX_ALIAS_COUNT] }, as: 'alias', in: long('$$alias', 512) } }] }] };
const collegeFields = { name: 512, slug: 256, shortName: 256, cityName: 512, stateName: 512, status: 32, ownership: 128, dataSourceNote: 2000 };
const rankingFields = { collegeName: 512, publisher: 128, categoryName: 256, sourceUrl: 2000, status: 32 };
const texts = (fields: Record<string, number>) => Object.fromEntries(Object.entries(fields).map(([field, max]) => [field, text('$' + field, max)]));
const longFields = (fields: Record<string, number>) => Object.entries(fields).map(([field, max]) => long('$' + field, max));

export function manifestCollegePipeline(): PipelineStage[] {
    return [
        // Aggregate intentionally includes every status, including deleted records.
        { $sort: { _id: 1 } }, { $limit: MANIFEST_SNAPSHOT_LIMIT + 1 },
        { $project: { _id: 1, ...texts(collegeFields), aliases, contact: { website: text('$contact.website', 2000) },
            isDeleted: { $eq: ['$isDeleted', true] }, oversized: { $or: [...longFields(collegeFields), long('$contact.website', 2000), aliasOverflow] } } },
    ];
}
export function manifestRankingPipeline(): PipelineStage[] {
    return [
        { $sort: { _id: 1 } }, { $limit: MANIFEST_SNAPSHOT_LIMIT + 1 },
        { $project: { _id: 1, ...texts(rankingFields), year: number('$year'), rank: number('$rank'), score: number('$score'), college: { $cond: [{ $eq: [{ $type: '$college' }, 'objectId'] }, '$college', { $cond: [{ $regexMatch: { input: { $cond: [typeString('$college'), '$college', ''] }, regex: '^[a-fA-F0-9]{24}$' } }, '$college', null] }] },
            oversized: { $or: longFields(rankingFields) } } },
    ];
}

/** Exact neutral aliases and domains need complete identity fields, not a fuzzy
 * search or partial sample. Raw projected values stay server-side. */
export async function getManifestCoverage(actor: CoverageActor): Promise<CoverageReport | null> {
    requireManifestCoverage(actor);
    try {
        await connectToDatabase();
        const [colleges, rankings] = await Promise.all([
            College.aggregate<CoverageCollege>(manifestCollegePipeline()).option({ maxTimeMS: MAX_TIME_MS }).exec(),
            Ranking.aggregate<CoverageRanking>(manifestRankingPipeline()).option({ maxTimeMS: MAX_TIME_MS }).exec(),
        ]);
        // Any incomplete field/row sample invalidates exact absence claims.
        if (colleges.length > MANIFEST_SNAPSHOT_LIMIT || rankings.length > MANIFEST_SNAPSHOT_LIMIT || colleges.some(row => row.oversized) || rankings.some(row => row.oversized)) return null;
        return buildManifestCoverage(colleges, rankings);
    } catch { return null; }
}
