import 'server-only';

import type { PipelineStage } from 'mongoose';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import {
    AUTHORITY_REFERENCE_PATTERN,
    IP_WEBSITE_PATTERN,
    PLACEHOLDER_WEBSITE_PATTERN,
    QUALITY_FLAGS,
    QUALITY_REVIEW_PAGE_SIZE,
    WEBSITE_CANDIDATE_PATTERN,
    isRecognisedAuthorityUrl,
    safeCatalogueEvidenceUrl,
    sourceReferences,
    type CatalogueQualityQuery,
    type QualityCounts,
    type QualityFlags,
} from '@/lib/catalogue-quality';
import { AuthorizationError, can, type SessionActor } from '@/lib/auth/rbac';
import { escapeRegex } from '@/lib/utils';
import { connectToDatabase } from '@/db/connect';
import { College, Ranking } from '@/db/models/college.model';

const asText = (field: string) => ({
    $trim: { input: { $convert: { input: field, to: 'string', onError: '', onNull: '' } } },
});

const missingText = (field: string) => ({ $eq: [asText(field), ''] });
const matches = (field: string, regex: RegExp) => ({ $regexMatch: { input: asText(field), regex } });
const nonnegative = (field: string) => ({ $and: [{ $isNumber: field }, { $gte: [field, 0] }] });

interface RawRankingEvidence {
    publisher?: string;
    categoryName?: string;
    year?: number;
    rank?: number;
    sourceUrl?: string;
}

interface RawQualityRow {
    _id: unknown;
    name: string;
    slug: string;
    cityName?: string;
    stateName?: string;
    status: string;
    updatedAt?: Date;
    isVerified?: boolean;
    dataSourceNote?: string;
    contact?: { website?: string };
    ranking?: { nirfOverall?: number; nirfCategory?: number; nirfCategoryName?: string; year?: number };
    flags: QualityFlags;
    needsReview: boolean;
    rankingEvidence?: RawRankingEvidence[];
}

interface AggregateResult {
    summary: QualityCounts[];
    totalMatches: { count: number }[];
    rows: RawQualityRow[];
}

/**
 * Scope/search apply to both headline counts and queue. A selected review flag
 * only narrows the queue, so switching queues does not change the denominator.
 * All joins are after pagination; no broad ranking-record exposure.
 */
export function buildCatalogueQualityPipeline(query: CatalogueQualityQuery, rankingCollection?: string): PipelineStage[] {
    const filter: Record<string, unknown> = { isDeleted: { $ne: true } };
    if (query.scope !== 'all') filter.status = query.scope;
    if (query.q) {
        const expression = new RegExp(escapeRegex(query.q), 'i');
        filter.$or = ['name', 'slug', 'cityName', 'stateName'].map((field) => ({ [field]: expression }));
    }

    const flags = {
        sampleMarked: { $eq: [{ $ifNull: ['$dataSourceNote', ''] }, DEMO_DATA_NOTICE] },
        missingSource: missingText('$dataSourceNote'),
        missingAuthorityReference: { $not: [matches('$dataSourceNote', AUTHORITY_REFERENCE_PATTERN)] },
        missingWebsite: {
            $or: [
                { $not: [matches('$contact.website', WEBSITE_CANDIDATE_PATTERN)] },
                matches('$contact.website', PLACEHOLDER_WEBSITE_PATTERN),
                matches('$contact.website', IP_WEBSITE_PATTERN),
            ],
        },
        missingFees: {
            $not: [{
                $and: [nonnegative('$feeRange.min'), nonnegative('$feeRange.max'), { $lte: ['$feeRange.min', '$feeRange.max'] }],
            }],
        },
        missingPlacement: {
            $not: [{
                $or: [
                    nonnegative('$placement.highestPackage'),
                    nonnegative('$placement.averagePackage'),
                    nonnegative('$placement.medianPackage'),
                    { $and: [nonnegative('$placement.placementPercentage'), { $lte: ['$placement.placementPercentage', 100] }] },
                ],
            }],
        },
        missingProgrammes: { $eq: [{ $size: { $cond: [{ $isArray: '$courses' }, '$courses', []] } }, 0] },
        missingAdmissions: missingText('$admissionsHtml'),
        unverified: { $ne: [{ $ifNull: ['$isVerified', false] }, true] },
    };

    const queueFilter = query.filter === 'all' ? {}
        : query.filter === 'needs-review' ? { needsReview: true }
            : { ['flags.' + query.filter]: true };

    return [
        { $match: filter },
        {
            $project: {
                name: 1, slug: 1, cityName: 1, stateName: 1, status: 1, updatedAt: 1,
                isVerified: 1, dataSourceNote: 1, 'contact.website': 1, ranking: 1,
                flags,
            },
        },
        { $set: { needsReview: { $or: QUALITY_FLAGS.map(({ key }) => '$flags.' + key) } } },
        {
            $facet: {
                summary: [
                    {
                        $group: {
                            _id: null,
                            total: { $sum: 1 },
                            needsReview: { $sum: { $cond: ['$needsReview', 1, 0] } },
                            ...Object.fromEntries(QUALITY_FLAGS.map(({ key }) => [key, { $sum: { $cond: ['$flags.' + key, 1, 0] } }])),
                        },
                    },
                    { $project: { _id: 0 } },
                ],
                totalMatches: [{ $match: queueFilter }, { $count: 'count' }],
                rows: [
                    { $match: queueFilter },
                    { $sort: { 'flags.sampleMarked': -1, 'flags.missingSource': -1, 'flags.missingAuthorityReference': -1, updatedAt: -1, _id: 1 } },
                    { $skip: (query.page - 1) * QUALITY_REVIEW_PAGE_SIZE },
                    { $limit: QUALITY_REVIEW_PAGE_SIZE },
                    ...(rankingCollection ? [{
                        $lookup: {
                            from: rankingCollection,
                            localField: '_id',
                            foreignField: 'college',
                            pipeline: [
                                { $match: { status: 'active' } },
                                { $sort: { year: -1 as const, rank: 1 as const } },
                                { $limit: 5 },
                                { $project: { _id: 0, publisher: 1, categoryName: 1, year: 1, rank: 1, sourceUrl: 1 } },
                            ],
                            as: 'rankingEvidence',
                        },
                    }] : []),
                ],
            },
        },
    ];
}

export interface CatalogueQualityRow extends Omit<RawQualityRow, '_id' | 'contact' | 'rankingEvidence'> {
    id: string;
    website?: string;
    references: ReturnType<typeof sourceReferences>;
    rankingEvidence?: (RawRankingEvidence & { recognisedAuthority: boolean })[];
}

export interface CatalogueQualityReport {
    counts: QualityCounts;
    matches: number;
    rows: CatalogueQualityRow[];
    canReviewRankings: boolean;
}

/** Server-only guard; the page must still guard its own route before calling. */
export async function getCatalogueQuality(
    actor: Pick<SessionActor, 'permissions'>,
    query: CatalogueQualityQuery,
): Promise<CatalogueQualityReport> {
    if (!can(actor, 'college.read')) throw new AuthorizationError();
    const canReviewRankings = can(actor, 'ranking.manage');
    await connectToDatabase();
    const [result] = await College.aggregate<AggregateResult>(
        buildCatalogueQualityPipeline(query, canReviewRankings ? Ranking.collection.name : undefined),
    ).option({ maxTimeMS: 12_000 }).exec();
    const zeroCounts = Object.fromEntries(QUALITY_FLAGS.map(({ key }) => [key, 0])) as QualityCounts;
    return {
        counts: result?.summary[0] ?? { ...zeroCounts, total: 0, needsReview: 0 },
        matches: result?.totalMatches[0]?.count ?? 0,
        rows: (result?.rows ?? []).map(({ _id, contact, rankingEvidence, ...record }) => ({
            ...record,
            id: String(_id),
            website: safeCatalogueEvidenceUrl(contact?.website),
            references: sourceReferences(record.dataSourceNote),
            ...(canReviewRankings && rankingEvidence ? {
                rankingEvidence: rankingEvidence.map((row) => ({
                    ...row,
                    sourceUrl: safeCatalogueEvidenceUrl(row.sourceUrl),
                    recognisedAuthority: isRecognisedAuthorityUrl(row.sourceUrl),
                })),
            } : {}),
        })),
        canReviewRankings,
    };
}
