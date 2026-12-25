import 'server-only';
import { createHash } from 'node:crypto';
import { slugify } from '@/lib/utils';
import first from '../../../data/verified/nirf-2025-cohort.json';
import second from '../../../data/verified/nirf-2025-cohort-2.json';
import third from '../../../data/verified/nirf-2025-cohort-3.json';
import fourth from '../../../data/verified/nirf-2025-cohort-4.json';
import fifth from '../../../data/verified/nirf-2025-cohort-5.json';

export interface ReviewedInstitution {
    sourceId: string; name: string; city: string; state: string; rank: number; score: number;
    website: string; ownership: string; ownershipSource: string; category: string;
    rankingYear: number; rankingSource: string;
}

export interface ReviewedCohort {
    key: string; file: string; retrievedOn: string; institutions: ReviewedInstitution[];
}

/** Fixed repository-reviewed inputs only; no caller-supplied paths or remote fetch. */
export const REVIEWED_COHORTS: ReviewedCohort[] = [
    { key: '1', file: 'data/verified/nirf-2025-cohort.json', ...first },
    { key: '2', file: 'data/verified/nirf-2025-cohort-2.json', ...second },
    { key: '3', file: 'data/verified/nirf-2025-cohort-3.json', ...third },
    { key: '4', file: 'data/verified/nirf-2025-cohort-4.json', ...fourth },
    { key: '5', file: 'data/verified/nirf-2025-cohort-5.json', ...fifth },
];

export function selectedCohort(value: unknown): ReviewedCohort {
    return REVIEWED_COHORTS.find(cohort => cohort.key === value) ?? REVIEWED_COHORTS[0];
}

/** Must match the additive importer; collisions are not safe insert candidates. */
export const expectedCollegeSlug = (row: ReviewedInstitution) => slugify(row.name + ' ' + row.city);
export const expectedImportId = (key: string) => createHash('sha256').update('verified-college-v2:' + key).digest('hex').slice(0, 24);

export interface CollegeIdentity {
    _id: unknown; name?: string; slug?: string; cityName?: string; stateName?: string;
    status?: string; isDeleted?: boolean; dataSourceNote?: string;
}
export interface RankingIdentity {
    _id: unknown; publisher?: string; year?: number; categoryName?: string; college?: unknown; collegeName?: string;
    rank?: number; score?: number; sourceUrl?: string; status?: string;
}
export type ReviewState = 'existing' | 'missing' | 'conflict';
export interface ImportReviewRow {
    source: ReviewedInstitution;
    state: ReviewState;
    reasons: string[];
    matched: { id: string; name: string; slug: string; status: string; deleted: boolean; match: string[] }[];
    ranking: 'matching' | 'absent' | 'conflict';
}

const sameName = (value: unknown, row: ReviewedInstitution) => String(value).toLowerCase() === row.name.toLowerCase();

export function classifyImportIdentity(row: ReviewedInstitution, colleges: CollegeIdentity[], rankings: RankingIdentity[]): ImportReviewRow {
    const slug = expectedCollegeSlug(row);
    const collegeId = expectedImportId('college:' + row.sourceId);
    const rankingId = expectedImportId('ranking:' + row.sourceId + ':' + row.rankingYear);
    const matching = colleges.flatMap(college => {
        const match = [
            ...(college.slug === slug ? ['Exact expected slug'] : []),
            ...(sameName(college.name, row) && college.cityName === row.city ? ['Exact name + city'] : []),
            ...(typeof college.dataSourceNote === 'string' && college.dataSourceNote.includes('(' + row.sourceId + ')') ? ['Recorded NIRF ID token'] : []),
        ];
        const idCollision = String(college._id) === collegeId;
        return match.length || idCollision ? [{ college, match, idCollision }] : [];
    });
    const matched = matching.map(({ college, match, idCollision }) => ({
        id: String(college._id), name: college.name ?? 'Unnamed institution', slug: college.slug ?? '',
        status: college.status ?? 'unknown', deleted: college.isDeleted === true,
        match: [...match, ...(idCollision ? ['Expected import document ID'] : [])],
    }));
    const relatedRankings = rankings.filter(rank => String(rank._id) === rankingId
        || (rank.publisher === 'NIRF' && rank.year === row.rankingYear && rank.categoryName === row.category && rank.collegeName === row.name)
        || (matching.some(({ college }) => String(college._id) === String(rank.college)) && rank.publisher === 'NIRF' && rank.year === row.rankingYear && rank.categoryName === row.category));
    const reasons: string[] = [];
    let state: ReviewState = matching.length ? 'existing' : 'missing';
    if (matching.length > 1) {
        state = 'conflict'; reasons.push('Multiple catalogue records match this identity. Reconcile before any import.');
    }
    if (matching.length === 1) {
        const { college, match } = matching[0];
        const rawNote = typeof college.dataSourceNote === 'string' ? college.dataSourceNote : '';
        const recordedIds = [...new Set((rawNote.match(/\(IR-[A-Z]+-[A-Z]+-\d+\)/g) ?? []).map(token => token.slice(1, -1)))];
        if (recordedIds.some(id => id !== row.sourceId)) {
            state = 'conflict'; reasons.push('A different NIRF ID token is recorded on the matching college. Reconcile source identity.');
        }
        if (!match.length || !sameName(college.name, row) || college.cityName !== row.city
            || college.stateName !== row.state) {
            state = 'conflict'; reasons.push('Matching identifier has a different or incomplete institution name/location. Review manually.');
        } else reasons.push('Matching catalogue identity already exists. The importer preserves it rather than overwriting or republishing it.');
        if (college.isDeleted === true || college.status !== 'published') reasons.push('Existing record is deleted or not published; this review does not restore or publish it.');
    }
    let ranking: ImportReviewRow['ranking'] = 'absent';
    if (relatedRankings.length) {
        const expected = matching.length === 1 && relatedRankings.length === 1 && relatedRankings.every(rank =>
            rank.publisher === 'NIRF' && rank.year === row.rankingYear && rank.categoryName === row.category
            && rank.collegeName === row.name && String(rank.college) === String(matching[0].college._id)
            && rank.rank === row.rank && rank.score === row.score && rank.sourceUrl === row.rankingSource && rank.status === 'active');
        ranking = expected ? 'matching' : 'conflict';
        if (!expected) {
            state = 'conflict';
            reasons.push('A related NIRF ranking or deterministic ranking ID exists but does not match the source row and linked institution exactly.');
        }
    }
    if (state === 'missing') reasons.push('No matching college identity or related ranking in the bounded snapshot. This is not a complete importer dry run.');
    if (state === 'existing' && ranking === 'absent') reasons.push('The matching source ranking was not found. Review ranking evidence separately; an existing identity will be skipped by the importer.');
    return { source: row, state, reasons, matched, ranking };
}
