import 'server-only';
import { createHash } from 'node:crypto';
import { getOfficialExamCatalogueRecords, parseOfficialExamFilters, type OfficialExamRecord } from '@/lib/official-exam-catalogue';

export const EXAM_SOURCE_REVIEW_PAGE_SIZE = 24;
export const EXAM_SOURCE_REVIEW_ROUTE = '/admin/exams/source-review';

type SourceIdentity = Pick<OfficialExamRecord, 'slug' | 'name' | 'shortName' | 'examYear' | 'conductingBody' |
    'level' | 'category' | 'mode' | 'officialWebsite' | 'identitySource' | 'aliases'>;
export type ExamSourceRow = SourceIdentity & {
    cohort: number; reviewedOn: string; calendarMilestones: number; courseCandidates: number;
    institutionReferences: number; expectedExamId: string; expectedEventIds: string[];
};
export type ExamSourceState = 'exact' | 'review' | 'collision' | 'missing';

function stableId(key: string): string {
    return createHash('sha256').update(key).digest('hex').slice(0, 24);
}

/** Identical to the exact-token normalization in the standalone importer.
 * This is not fuzzy matching and never infers equivalence from a similar name. */
export function normalizeExamSourceIdentity(value: unknown): string {
    return typeof value === 'string' ? value.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g, '') : '';
}

const validatedRows = getOfficialExamCatalogueRecords();
export const EXAM_SOURCE_COHORTS = [...new Set(validatedRows.map(row => row.cohort))].sort((a,b) => a-b).map(cohort => {
    const rows = validatedRows.filter(row => row.cohort === cohort);
    return {
        cohort, reviewedOn: rows[0]!.reviewedOn,
        manifestFile: `data/verified/exam-identities-cohort-${cohort}.json`,
        identities: rows.length,
        calendarMilestones: rows.reduce((n, row) => n + row.events.length, 0),
        courseCandidates: rows.reduce((n, row) => n + row.courseLinks.length, 0),
    };
});

function sourceRow(row: OfficialExamRecord): ExamSourceRow {
    const { cohort, reviewedOn } = row;
    return {
        slug: row.slug, name: row.name, shortName: row.shortName, examYear: row.examYear,
        conductingBody: row.conductingBody, level: row.level, category: row.category,
        mode: row.mode, officialWebsite: row.officialWebsite, identitySource: row.identitySource,
        aliases: row.aliases, cohort, reviewedOn, calendarMilestones: row.events.length,
        courseCandidates: row.courseLinks.length, institutionReferences: row.institutionReferences.length,
        expectedExamId: stableId(`exam-cohort-${cohort}|${row.slug}`),
        expectedEventIds: row.events.map(event => stableId(`exam-cohort-${cohort}-event|${row.slug}|${row.examYear}|${event.key}`)),
    };
}

export const EXAM_SOURCE_ROWS: readonly ExamSourceRow[] = validatedRows.map(sourceRow);
if (new Set(EXAM_SOURCE_ROWS.map(row => row.slug)).size !== EXAM_SOURCE_ROWS.length) {
    throw new Error('Duplicate canonical source exam slug');
}

export const EXAM_SOURCE_SUMMARY = Object.freeze({
    identities: EXAM_SOURCE_ROWS.length,
    calendarMilestones: EXAM_SOURCE_ROWS.reduce((n, row) => n + row.calendarMilestones, 0),
    courseCandidates: EXAM_SOURCE_ROWS.reduce((n, row) => n + row.courseCandidates, 0),
    institutionReferences: EXAM_SOURCE_ROWS.reduce((n, row) => n + row.institutionReferences, 0),
});

export interface StoredExamIdentity {
    _id: unknown; slug?: unknown; name?: unknown; shortName?: unknown; slugHistory?: unknown;
    examYear?: unknown; conductingBody?: unknown; level?: unknown; category?: unknown;
    mode?: unknown; officialWebsite?: unknown; status?: unknown; isDeleted?: unknown;
}
export interface StoredExamDateIdentity { _id: unknown; exam?: unknown; }
export interface ExamSourceReviewRow {
    slug: string;
    state: ExamSourceState;
    reasons: string[];
    matched: { id: string | null; status: string; deleted: boolean; canonical: boolean }[];
}
export interface ExamSourceReviewReport {
    stored: number;
    published: number;
    counts: Record<ExamSourceState, number>;
    rows: ExamSourceReviewRow[];
}

const objectId = /^[a-f0-9]{24}$/i;
const knownStatuses = new Set(['draft', 'in_review', 'scheduled', 'published', 'archived']);
const safeId = (id: unknown) => objectId.test(String(id)) ? String(id) : null;
function storedKeys(row: StoredExamIdentity): string[] {
    const history = Array.isArray(row.slugHistory) ? row.slugHistory.map(h => h?.slug) : [];
    return [row.slug, row.name, row.shortName, ...history].map(normalizeExamSourceIdentity).filter(Boolean);
}
const SOURCE_FIELDS = ['name','shortName','conductingBody','level','category','examYear','officialWebsite'] as const;

function sourceKeys(row: ExamSourceRow): string[] {
    return [...new Set([row.slug, row.name, row.shortName, ...row.aliases].map(normalizeExamSourceIdentity).filter(Boolean))];
}
function sameMode(source: readonly string[], stored: unknown): boolean {
    return Array.isArray(stored) && stored.length === source.length && source.every((value, index) => stored[index] === value);
}

/** One complete all-status snapshot is required. Every potential collision,
 * including a soft-deleted record, aliases and a prior slug, blocks the same
 * identity as the importer. No raw stored notes, names or URLs leave this seam. */
export function compareExamSources(exams: readonly StoredExamIdentity[], dates: readonly StoredExamDateIdentity[]): ExamSourceReviewReport {
    const byKey = new Map<string, Set<StoredExamIdentity>>();
    const byId = new Map<string, StoredExamIdentity>();
    for (const exam of exams) {
        byId.set(String(exam._id), exam);
        for (const key of storedKeys(exam)) {
            const values = byKey.get(key) ?? new Set<StoredExamIdentity>();
            values.add(exam);
            byKey.set(key, values);
        }
    }
    const dateIds = new Set(dates.map(date => String(date._id)));
    const dateOwners = new Set(dates.map(date => String(date.exam)));
    const counts: Record<ExamSourceState, number> = { exact: 0, review: 0, collision: 0, missing: 0 };
    const rows = EXAM_SOURCE_ROWS.map(source => {
        const matches = new Set<StoredExamIdentity>();
        for (const key of sourceKeys(source)) for (const exam of byKey.get(key) ?? []) matches.add(exam);
        const byExpectedId = byId.get(source.expectedExamId);
        if (byExpectedId) matches.add(byExpectedId);
        const records = [...matches];
        const matched = records.map(exam => ({
            id: safeId(exam._id), canonical: exam.slug === source.slug,
            status: typeof exam.status === 'string' && knownStatuses.has(exam.status) ? exam.status : 'unknown',
            deleted: exam.isDeleted === true,
        }));
        let state: ExamSourceState = 'missing';
        const reasons: string[] = [];
        if (records.length > 1) {
            state = 'collision'; reasons.push('Multiple stored records match an exact normalized identity token or the expected import ID.');
        } else if (records.length === 1) {
            const exam = records[0]!;
            if (exam.slug !== source.slug) {
                state = 'collision'; reasons.push('A different canonical slug matches a reviewed identity token, prior slug or expected import ID.');
            } else {
                const fields = SOURCE_FIELDS.filter(field => source[field] !== exam[field]);
                if (fields.length) reasons.push('Stored canonical identity differs in: ' + fields.join(', ') + '.');
                if (!sameMode(source.mode, exam.mode)) reasons.push('Stored test mode differs from the source snapshot.');
                if (exam.status !== 'published' || exam.isDeleted !== false) reasons.push('Canonical record is not explicitly published and non-deleted.');
                state = reasons.length ? 'review' : 'exact';
                if (state === 'exact') reasons.push('Canonical slug and reviewed identity fields match a published, non-deleted record.');
            }
        } else if (dateOwners.has(source.expectedExamId) || source.expectedEventIds.some(id => dateIds.has(id))) {
            state = 'collision'; reasons.push('An existing exam-date association or deterministic event ID must be reviewed before any insert.');
        } else {
            reasons.push('No matching stored identity or checked date-ID collision was found. The operator import preview is still required.');
        }
        counts[state]++;
        return { slug: source.slug, state, reasons, matched };
    });
    return {
        stored: exams.length,
        published: exams.filter(exam => exam.status === 'published' && exam.isDeleted !== true).length,
        counts, rows,
    };
}

export type ExamSourceQuery = { cohort: number | null; q: string; state: 'all' | ExamSourceState; page: number; check: boolean };
const states = new Set(['exact', 'review', 'collision', 'missing']);
export function parseExamSourceReviewQuery(params: Record<string, string | string[] | undefined>): ExamSourceQuery {
    const check = params.check === '1';
    return {
        check,
        cohort: EXAM_SOURCE_COHORTS.find(row => String(row.cohort) === params.cohort)?.cohort ?? null,
        q: parseOfficialExamFilters({ q: params.q }).q,
        state: check && typeof params.state === 'string' && states.has(params.state) ? params.state as ExamSourceState : 'all',
        page: typeof params.page === 'string' && /^[1-9]\d{0,2}$/.test(params.page) ? Number(params.page) : 1,
    };
}
export function examSourceReviewHref(query: ExamSourceQuery, page: number): string {
    const params = new URLSearchParams();
    if (query.cohort) params.set('cohort', String(query.cohort));
    if (query.q) params.set('q', query.q);
    if (query.check) params.set('check', '1');
    if (query.check && query.state !== 'all') params.set('state', query.state);
    if (page > 1) params.set('page', String(page));
    return EXAM_SOURCE_REVIEW_ROUTE + (params.size ? '?' + params : '');
}
export function selectExamSourceReviewPage(query: ExamSourceQuery, review: ExamSourceReviewReport | null) {
    const bySlug = new Map<string, ExamSourceReviewRow>(review?.rows.map(row => [row.slug, row] as const));
    const term = query.q.toLowerCase();
    const matches = EXAM_SOURCE_ROWS.filter(row =>
        (!query.cohort || row.cohort === query.cohort)
        && (!term || [row.name, row.shortName, row.slug, row.conductingBody].some(value => value.toLowerCase().includes(term)))
        && (!review || query.state === 'all' || bySlug.get(row.slug)?.state === query.state));
    const pages = Math.max(1, Math.ceil(matches.length / EXAM_SOURCE_REVIEW_PAGE_SIZE));
    const page = Math.min(query.page, pages);
    return {
        page, pages, total: matches.length,
        items: matches.slice((page - 1) * EXAM_SOURCE_REVIEW_PAGE_SIZE, page * EXAM_SOURCE_REVIEW_PAGE_SIZE)
            .map(source => ({ source, comparison: bySlug.get(source.slug) })),
    };
}
