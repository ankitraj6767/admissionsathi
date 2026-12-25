import { AICTE_2026_NSP, verifiedAicteDemoScholarship } from '@/config/aicte-scholarships-2026';
import 'server-only';
import type { SearchQueryDoc, SearchSynonymDoc } from '@/db/models/system.model';
import { toPlain } from '@/db/repositories/base.repository';
import {
    createSearchQuery,
    findSynonymsForTerm,
    listAllSynonyms,
    listSearchSynonymCandidates,
    listRecentSearchQueries,
} from '@/db/repositories/system.repository';
import { collegeAutocomplete, listCollegeSearchCandidates } from '@/db/repositories/college.repository';
import { courseAutocomplete, listCourseSearchCandidates } from '@/db/repositories/course.repository';
import { examAutocomplete } from '@/db/repositories/exam.repository';
import { articleAutocomplete } from '@/db/repositories/content.repository';
import { cityAutocomplete, stateAutocomplete } from '@/db/repositories/geo.repository';
import { listPredictorSearchCandidates } from '@/db/repositories/predictor.repository';
import { scholarshipAutocomplete } from '@/db/repositories/finance.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { formatCompactINR } from '@/lib/utils';
import { markReadFailure, UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { logger } from '@/lib/logger';
import { SEARCH_EXAMPLES, searchAnalyticsTopic } from '@/lib/search-privacy';
import { boundedSearchTerms, rankCatalogCandidates } from '@/lib/catalog-search';
import type { SearchEntityType } from '@/config/constants';

export interface SearchHit {
    type: SearchEntityType;
    id: string;
    label: string;
    sublabel?: string;
    url: string;
    meta?: string;
    badge?: string;
    promoted?: boolean;
}

export interface SearchGroup {
    type: SearchEntityType;
    label: string;
    hits: SearchHit[];
}

export interface SearchResponse {
    term: string;
    groups: SearchGroup[];
    total: number;
    tookMs: number;
    unavailable?: boolean;
}

const GROUP_LABELS: Record<SearchEntityType, string> = {
    college: 'Colleges',
    course: 'Courses',
    exam: 'Exams',
    article: 'Articles',
    scholarship: 'Scholarships',
    predictor: 'Predictors',
    city: 'Cities',
    state: 'States',
};

// The candidate list is identical for every term, so cache it once and match
// against normalized labels without fetching or lowercasing them per keystroke.
const getPredictorSearchCandidates = cached(async () => (await listPredictorSearchCandidates()).map((row) => ({
    id: String(row._id),
    name: row.name,
    matchName: row.name.toLowerCase(),
    matchExam: (row.examShortName ?? '').toLowerCase(),
    slug: row.slug,
    subtitle: row.subtitle,
})), ['search-predictor-candidates'], {
    tags: [CACHE_TAGS.predictors], revalidate: CACHE_TTL.short,
});

const MAX_CATALOG_SNAPSHOT = 400;
const MAX_SYNONYM_SNAPSHOT = 200;
const MAX_SNAPSHOT_BYTES = 512_000;

type Snapshot<T> = { complete: true; rows: T[] } | { complete: false; rows: [] };

/** Only bounded, projected public catalogue rows are cached, never a user's query.
 * Oversized catalogues use the complete native lookup rather than partial matching. */
function makeSnapshot<T>(rows: T[], limit: number): Snapshot<T> {
    if (rows.length > limit) return { complete: false, rows: [] };
    const serial = JSON.stringify(rows);
    if (Buffer.byteLength(serial, 'utf8') > MAX_SNAPSHOT_BYTES) return { complete: false, rows: [] };
    return { complete: true, rows: JSON.parse(serial) as T[] };
}

const getCollegeCandidates = cached(async () => makeSnapshot(
    await listCollegeSearchCandidates(MAX_CATALOG_SNAPSHOT + 1), MAX_CATALOG_SNAPSHOT,
), ['search-college-public-candidates-v1'], { tags: [CACHE_TAGS.colleges], revalidate: CACHE_TTL.short });
const getCourseCandidates = cached(async () => makeSnapshot(
    await listCourseSearchCandidates(MAX_CATALOG_SNAPSHOT + 1), MAX_CATALOG_SNAPSHOT,
), ['search-course-public-candidates-v1'], { tags: [CACHE_TAGS.courses], revalidate: CACHE_TTL.short });
const getSynonymCandidates = cached(async () => makeSnapshot(
    await listSearchSynonymCandidates(MAX_SYNONYM_SNAPSHOT + 1), MAX_SYNONYM_SNAPSHOT,
), ['search-active-public-synonym-candidates-v1'], { tags: ['search-synonyms'], revalidate: CACHE_TTL.short });

/**
 * Expands the query with admin-managed synonyms and returns promoted results.
 * This is the seam that lets us swap the MongoDB implementation for Atlas Search
 * later without touching callers.
 */
async function resolveSynonyms(term: string): Promise<{ terms: string[]; promoted: SearchHit[] }> {
    const normalized = term.trim().toLowerCase().replace(/\s+/g, ' ');
    const snapshot = await getSynonymCandidates();
    const rows = snapshot.complete
        ? snapshot.rows.filter((row) => row.term === normalized || (Array.isArray(row.synonyms) && row.synonyms.includes(normalized))).slice(0, 5)
        : await findSynonymsForTerm(normalized, 5);


    const terms = new Set<string>([normalized]);
    const promoted: SearchHit[] = [];

    rows.forEach((row) => {
        terms.add(row.term);
        (row.synonyms ?? []).forEach((s) => { if (typeof s === 'string') terms.add(s.toLowerCase()); });
        if (row.promotedUrl && row.promotedLabel && row.promotedEntityType) {
            promoted.push({
                type: row.promotedEntityType as SearchEntityType,
                id: String(row._id),
                label: row.promotedLabel,
                url: row.promotedUrl,
                promoted: true,
                badge: 'Suggested',
            });
        }
    });

    return { terms: boundedSearchTerms(Array.from(terms)), promoted };
}

async function searchScholarships(term: string, limit = 3): Promise<SearchHit[]> {
    const rows = await scholarshipAutocomplete(term, limit);
    return rows.map((s) => {
        const verified = verifiedAicteDemoScholarship(s);
        return {
            type: 'scholarship' as const,
            id: String(s._id),
            label: verified?.title ?? s.name,
            sublabel: verified ? 'AICTE' : s.provider,
            url: `/scholarships/${s.slug}`,
            meta: verified ? `Student deadline: ${AICTE_2026_NSP.studentDeadline}` : s.amountMax ? `Up to ${formatCompactINR(s.amountMax)}` : undefined,
        };
    });
}

/** Global search used by the header dialog, hero search card and /search page. */
async function loadGlobalSearch(
    rawTerm: string,
    options: { limitPerGroup?: number; types?: SearchEntityType[] } = {},
): Promise<SearchResponse> {
    const started = Date.now();
    const term = rawTerm.trim().slice(0, 80);

    if (term.length < 2) {
        return { term, groups: [], total: 0, tookMs: 0 };
    }

    const limit = Math.max(1, Math.min(20, options.limitPerGroup ?? 5));
    const types = options.types;
    if (types?.length === 0) return { term, groups: [], total: 0, tookMs: Date.now() - started };
    const want = (t: SearchEntityType) => !types || types.includes(t);

    // Candidate reads do not depend on the visitor's term, so start the cold
    // catalogue reads and synonym read together. A warm small catalogue needs
    // no database connection or term-specific Mongo query at all.
    const [{ terms, promoted }, collegeCandidates, courseCandidates] = await Promise.all([
        resolveSynonyms(term),
        want('college') ? getCollegeCandidates() : Promise.resolve(null),
        want('course') ? getCourseCandidates() : Promise.resolve(null),
    ]);
    const searchTerms = terms.length ? terms : [term];
    // Other entity types retain their native matching; only try alternatives when the first
    // query found too few results, cap the number of reads, and deduplicate by stable identity.
    async function alternatives<T>(lookup: (query: string, count: number) => Promise<T[]>, max: number, id: (row: T) => string): Promise<T[]> {
        const found = new Map<string, T>();
        for (const query of searchTerms.slice(0, 3)) {
            for (const row of await lookup(query, max)) {
                if (!found.has(id(row))) found.set(id(row), row);
            }
            if (found.size >= max) break;
        }
        return [...found.values()].slice(0, max);
    }

    const [colleges, courses, exams, articles, scholarships, cities, states, predictors] =
        await Promise.all([
            collegeCandidates ? (collegeCandidates.complete ? Promise.resolve(rankCatalogCandidates(collegeCandidates.rows, searchTerms, 'college', limit)) : collegeAutocomplete(searchTerms, limit)) : Promise.resolve([]),
            courseCandidates ? (courseCandidates.complete ? Promise.resolve(rankCatalogCandidates(courseCandidates.rows, searchTerms, 'course', limit)) : courseAutocomplete(searchTerms, limit)) : Promise.resolve([]),
            want('exam') ? alternatives(examAutocomplete, limit, (row) => String(row._id)) : Promise.resolve([]),
            want('article') ? alternatives(articleAutocomplete, 3, (row) => String(row._id)) : Promise.resolve([]),
            want('scholarship') ? alternatives(searchScholarships, 3, (row) => row.id) : Promise.resolve([]),
            want('city') ? alternatives(cityAutocomplete, 3, (row) => String(row._id)) : Promise.resolve([]),
            want('state') ? alternatives(stateAutocomplete, 2, (row) => String(row._id)) : Promise.resolve([]),
            want('predictor') ? getPredictorSearchCandidates() : Promise.resolve([]),
        ]);

    const groups: SearchGroup[] = [];

    if (colleges.length) {
        groups.push({
            type: 'college',
            label: GROUP_LABELS.college,
            hits: colleges.map((c) => ({
                type: 'college' as const,
                id: String(c._id),
                label: c.name,
                sublabel: [c.cityName, c.stateName].filter(Boolean).join(', '),
                url: `/colleges/${c.slug}`,
                meta: c.ownership,
            })),
        });
    }

    if (courses.length) {
        groups.push({
            type: 'course',
            label: GROUP_LABELS.course,
            hits: courses.map((c) => ({
                type: 'course' as const,
                id: String(c._id),
                label: c.name,
                sublabel: c.categoryName,
                url: `/courses/${c.slug}`,
                meta: c.level,
            })),
        });
    }

    if (exams.length) {
        groups.push({
            type: 'exam',
            label: GROUP_LABELS.exam,
            hits: exams.map((e) => ({
                type: 'exam' as const,
                id: String(e._id),
                label: `${e.shortName} — ${e.name}`,
                sublabel: e.category,
                url: `/exams/${e.slug}`,
                meta: e.examYear ? String(e.examYear) : undefined,
            })),
        });
    }

    const matchedPredictors = predictors
        .filter((p) => searchTerms.some((query) => p.matchName.includes(query.toLowerCase()) || p.matchExam.includes(query.toLowerCase())))
        .slice(0, 3);

    if (matchedPredictors.length) {
        groups.push({
            type: 'predictor',
            label: GROUP_LABELS.predictor,
            hits: matchedPredictors.map((p) => ({
                type: 'predictor' as const,
                id: p.id,
                label: p.name,
                sublabel: p.subtitle,
                url: `/predictors/${p.slug}`,
            })),
        });
    }

    if (scholarships.length) {
        groups.push({ type: 'scholarship', label: GROUP_LABELS.scholarship, hits: scholarships });
    }

    if (articles.length) {
        groups.push({
            type: 'article',
            label: GROUP_LABELS.article,
            hits: articles.map((a) => ({
                type: 'article' as const,
                id: String(a._id),
                label: a.title,
                sublabel: a.category,
                url: `/articles/${a.slug}`,
            })),
        });
    }

    if (cities.length) {
        groups.push({
            type: 'city',
            label: GROUP_LABELS.city,
            hits: cities.map((c) => ({
                type: 'city' as const,
                id: String(c._id),
                label: `Colleges in ${c.name}`,
                sublabel: c.stateName,
                url: `/colleges/city/${c.slug}`,
            })),
        });
    }

    if (states.length) {
        groups.push({
            type: 'state',
            label: GROUP_LABELS.state,
            hits: states.map((s) => ({
                type: 'state' as const,
                id: String(s._id),
                label: `Colleges in ${s.name}`,
                url: `/colleges/state/${s.slug}`,
            })),
        });
    }

    const scopedPromotions = promoted.filter((hit) => want(hit.type) && hit.url.startsWith('/') && !hit.url.startsWith('//') && !hit.url.includes('\\') && !/\s/.test(hit.url));
    const seenPromotions = new Set<string>();
    const uniquePromotions = scopedPromotions.filter((hit) => {
        if (seenPromotions.has(hit.url)) return false;
        seenPromotions.add(hit.url);
        return true;
    });
    for (const group of groups) group.hits = group.hits.filter((hit) => !seenPromotions.has(hit.url));
    const visible = groups.filter((group) => group.hits.length);
    if (uniquePromotions.length) visible.unshift({ type: uniquePromotions[0]!.type, label: 'Suggested', hits: uniquePromotions });

    const total = visible.reduce((sum, g) => sum + g.hits.length, 0);

    return { term, groups: visible, total, tookMs: Date.now() - started };
}

/** Mark incomplete reads even when a caller does not wrap the search in a read context. */
export async function globalSearch(
    rawTerm: string,
    options: { limitPerGroup?: number; types?: SearchEntityType[] } = {},
): Promise<SearchResponse> {
    const started = Date.now();
    try {
        return await withHealthyReads(() => loadGlobalSearch(rawTerm, options));
    } catch (error) {
        if (error instanceof UncacheableRead) {
            return { ...(error.getFallback() as SearchResponse), unavailable: true };
        }
        // An unexpected read error must not be represented as a successful empty search.
        markReadFailure();
        logger.warn('search.read_unavailable', { error: error instanceof Error ? error.name : 'unknown' });
        return { term: rawTerm.trim().slice(0, 80), groups: [], total: 0, tookMs: Date.now() - started, unavailable: true };
    }
}

/** Fire-and-forget analytics write; zero-result terms are flagged for the admin report. */
export async function logSearchQuery(input: {
    term: string;
    resultCount: number;
    userId?: string;
    anonymousId?: string;
    scope?: string;
}): Promise<void> {
    if (!Number.isInteger(input.resultCount) || input.resultCount < 0 || input.resultCount > 160) return;
    const topic = searchAnalyticsTopic(input.term);
    try {
        await createSearchQuery({
            term: topic,
            normalizedTerm: topic.toLowerCase(),
            resultCount: input.resultCount,
            zeroResults: input.resultCount === 0,
            scope: input.scope === 'autocomplete' ? 'autocomplete' : input.scope === 'search_page' ? 'search_page' : undefined,
        });
    } catch (error) {
        logger.warn('search.log_failed', {
            error: error instanceof Error ? error.message : String(error),
        });
    }
}

export interface SearchInsights {
    topTerms: { _id: string; count: number; zero: number }[];
    zeroTerms: { _id: string; count: number }[];
    recent: Pick<SearchQueryDoc, '_id' | 'term' | 'resultCount' | 'zeroResults' | 'createdAt'>[];
    synonyms: SearchSynonymDoc[];
}

/**
 * Everything the admin search screen needs in one call. Synonyms are read
 * unfiltered (not just active ones) so drafted rules stay visible to admins.
 */
export async function getSearchInsights(): Promise<SearchInsights> {
    const { getTopSearchTerms, getZeroResultTerms } = await import('@/services/analytics.service');
    const [topTerms, zeroTerms, recent, synonyms] = await Promise.all([
        getTopSearchTerms(30, 15),
        getZeroResultTerms(30, 15),
        listRecentSearchQueries(20),
        listAllSynonyms(50),
    ]);

    return {
        topTerms, zeroTerms,
        recent: toPlain(recent.map(row => ({ _id: row._id, term: searchAnalyticsTopic(row.term), resultCount: row.resultCount, zeroResults: row.zeroResults, createdAt: row.createdAt }))),
        synonyms: toPlain(synonyms),
    };
}

/** Editorial examples cannot expose visitor-provided strings, including legacy rows. */
export function getSearchExamples(limit = 6): string[] {
    return SEARCH_EXAMPLES.slice(0, Math.max(0, Math.min(SEARCH_EXAMPLES.length, limit)));
}
