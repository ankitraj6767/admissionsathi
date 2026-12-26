import { describe, expect, it } from 'vitest';
import { OFFICIAL_EXAM_COUNTS } from '@/lib/official-exam-catalogue';
import {
    compareExamSources, EXAM_SOURCE_COHORTS, EXAM_SOURCE_ROWS, EXAM_SOURCE_SUMMARY,
    examSourceReviewHref, normalizeExamSourceIdentity, parseExamSourceReviewQuery,
    selectExamSourceReviewPage, type ExamSourceRow, type StoredExamIdentity,
} from '@/lib/admin/exam-source-review';

function known(row: ExamSourceRow, overrides: Partial<StoredExamIdentity> = {}): StoredExamIdentity {
    return {
        _id: row.expectedExamId, slug: row.slug, name: row.name, shortName: row.shortName,
        conductingBody: row.conductingBody, level: row.level, category: row.category, mode: [...row.mode],
        examYear: row.examYear, officialWebsite: row.officialWebsite, status: 'published', isDeleted: false,
        ...overrides,
    };
}
describe('exact official exam source review', () => {
    it('reuses the validated source catalogue, not a live count or duplicated events', () => {
        expect(EXAM_SOURCE_COHORTS.slice(0,4).map(row => row.identities)).toEqual([49, 46, 54, 52]);
        expect(EXAM_SOURCE_SUMMARY.identities).toBe(OFFICIAL_EXAM_COUNTS.identities);
        expect(EXAM_SOURCE_SUMMARY.calendarMilestones).toBe(OFFICIAL_EXAM_COUNTS.events);
        expect(new Set(EXAM_SOURCE_ROWS.map(row => row.slug)).size).toBe(OFFICIAL_EXAM_COUNTS.identities);
        expect(new Set(EXAM_SOURCE_ROWS.flatMap(row => row.expectedEventIds)).size).toBe(OFFICIAL_EXAM_COUNTS.events);
    });

    it('distinguishes exact public identities, editable canonical changes, and protected collisions', () => {
        const [exact, edited, alias, prior, duplicate, removed, idCollision, orphan] = EXAM_SOURCE_ROWS;
        const report = compareExamSources([
            known(exact!),
            known(edited!, { examYear: edited!.examYear - 1, officialWebsite: 'private test note' }),
            { _id: 'a'.repeat(24), slug: 'unrelated-a', name: alias!.aliases[0] ?? alias!.shortName, status: 'draft' },
            { _id: 'b'.repeat(24), slug: 'unrelated-b', slugHistory: [{ slug: prior!.slug }], status: 'archived' },
            known(duplicate!), known(duplicate!, { _id: 'c'.repeat(24) }),
            known(removed!, { status: 'archived', isDeleted: true }),
            { _id: idCollision!.expectedExamId, slug: 'unrelated-id', name: 'Private stored payload' },
        ], [{ _id: 'd'.repeat(24), exam: orphan!.expectedExamId }]);
        const states = new Map(report.rows.map(row => [row.slug, row]));
        expect(report.stored).toBe(8);
        expect(report.published).toBe(4);
        expect(report.counts).toEqual({ exact: 1, review: 2, collision: 5, missing: EXAM_SOURCE_ROWS.length - 8 });
        expect(states.get(exact!.slug)?.state).toBe('exact');
        expect(states.get(edited!.slug)?.reasons.join(' ')).toContain('examYear');
        expect(states.get(removed!.slug)?.matched[0]?.deleted).toBe(true);
        for (const row of [alias, prior, duplicate, idCollision, orphan]) expect(states.get(row!.slug)?.state).toBe('collision');
        expect(JSON.stringify(report)).not.toContain('private test note');
        expect(JSON.stringify(report)).not.toContain('Private stored payload');
    });

    it('uses the importer normalization, not a guessed name/slug join', () => {
        const source = EXAM_SOURCE_ROWS[0]!;
        expect(normalizeExamSourceIdentity('ＭＨ — CET')).toBe('mhcet');
        const miss = compareExamSources([{ _id: 'a'.repeat(24), slug: source.slug + '-unrelated', name: source.name + ' other' }], []);
        expect(miss.rows.find(row => row.slug === source.slug)?.state).toBe('missing');
        const hit = compareExamSources([{ _id: 'a'.repeat(24), slug: 'unrelated', name: source.name.toUpperCase().replace(/ /g, '-') }], []);
        expect(hit.rows.find(row => row.slug === source.slug)?.state).toBe('collision');
    });

    it('keeps unverified or invalid query choices from implying a database comparison', () => {
        const parsed = parseExamSourceReviewQuery({ cohort: ['1','2'], check: ['1'], state: 'missing', page: '999999' });
        expect(parsed).toEqual({ cohort: null, check: false, state: 'all', q: '', page: 1 });
        expect(parseExamSourceReviewQuery({q:'private@example.invalid'}).q).toBe('');
        expect(parseExamSourceReviewQuery({q:'NTA  CUET'}).q).toBe('NTA CUET');
        const query = parseExamSourceReviewQuery({ cohort: '2', page: '2', check: '1', state: 'missing' });
        const report = compareExamSources([], []);
        const page = selectExamSourceReviewPage(query, report);
        expect(page.total).toBe(46);
        expect(page.items).toHaveLength(22);
        expect(page.items.every(item => item.source.cohort === 2 && item.comparison?.state === 'missing')).toBe(true);
        expect(examSourceReviewHref(query, 2)).toBe('/admin/exams/source-review?cohort=2&check=1&state=missing&page=2');
        expect(selectExamSourceReviewPage(query, null).items.every(item => item.comparison === undefined)).toBe(true);
    });
});
