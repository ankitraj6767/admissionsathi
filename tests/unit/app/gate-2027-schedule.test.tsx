import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ExamDetailPage from '@/app/(public)/exams/[slug]/page';
import ExamSectionPage from '@/app/(public)/exams/[slug]/[section]/page';
import ExamsPage from '@/app/(public)/filtered/exams/page';
import ExamsByCategoryPage from '@/app/(public)/filtered/exams/category/[slug]/page';
import { getExamDetail, searchExams } from '@/services/exam.service';

vi.mock('@/services/exam.service', () => ({
    getExamDetail: vi.fn(), searchExams: vi.fn(),
    buildExamFilterGroups: vi.fn().mockResolvedValue([]),
    resolveExamFilters: vi.fn().mockReturnValue({}), EXAM_SORTS: [],
}));
vi.mock('@/components/exams/exam-tabs', () => ({ ExamTabs: () => null }));
vi.mock('@/components/analytics/view-count-tracker', () => ({ ViewCountTracker: () => null }));
vi.mock('@/components/search/search-box', () => ({ SearchBox: () => null }));
vi.mock('@/components/shared/filter-panel', () => ({ FilterPanel: () => null }));
vi.mock('@/components/shared/sort-select', () => ({ SortSelect: () => null }));
vi.mock('@/components/shared/pagination', () => ({ Pagination: () => null }));

function exam(slug: string, examYear: number) {
    return {
        _id: slug + examYear, slug, examYear, name: slug.toUpperCase(), shortName: slug.toUpperCase(),
        conductingBody: 'Test authority', officialWebsite: 'https://example.org',
        registrationEnd: new Date('2026-04-25T00:00:00Z'), examDateFrom: new Date('2026-06-13T00:00:00Z'),
        examDateTo: new Date('2026-06-13T00:00:00Z'),
    };
}
function mockDetail(slug: string, year: number) {
    vi.mocked(getExamDetail).mockResolvedValue({
        exam: exam(slug, year),
        dates: [{ _id: 'demo', event: 'Unverified demonstration exam date', startDate: new Date('2026-06-13T00:00:00Z'), isKeyDate: true }],
        colleges: { items: [] }, papers: [], mocks: [], articles: [], predictors: [],
    } as unknown as Awaited<ReturnType<typeof getExamDetail>>);
}
const overview = (slug: string) => ExamDetailPage({ params: Promise.resolve({ slug }) });
const dates = (slug: string) => ExamSectionPage({ params: Promise.resolve({ slug, section: 'dates' }) });
const searchParams = Promise.resolve({});
const directory = () => ExamsPage({ searchParams });
const engineeringCategory = () => ExamsByCategoryPage({ params: Promise.resolve({ slug: 'engineering' }), searchParams });

const examDays = ['06', '07', '13', '14', '20', '21'].map((d) => `2027-02-${d}`);
const cutoff = 'dateTime="2026-11-30"';

describe('verified GATE 2027 schedule', () => {
    it.each([overview, dates])('shows only the verified dates, a date-only cutoff and a clear defect scope', async (load) => {
        mockDetail('gate', 2027);
        const html = renderToStaticMarkup(await load('gate'));
        for (const value of [
            cutoff, 'Only for existing applicants notified of a defect', 'Registration closed',
            '2026-11-10', '2026-11-14', 'Date not yet announced', 'has not published a cutoff time',
            'href="https://gate2027.iitm.ac.in/"', 'href="https://gate2027.iitm.ac.in/important_dates"',
            'href="https://gate2027.iitm.ac.in/?theme_id=14"', ...examDays,
        ]) expect(html).toContain(value);
        expect(html).not.toMatch(/2026-11-30T|Unverified demonstration|2026-06-13|example\.org|indicative demonstration values/);
    });

    it.each([['gate', 2028], ['other', 2027]] as const)('preserves unrelated dates for %s %s', async (slug, year) => {
        mockDetail(slug, year);
        expect(renderToStaticMarkup(await overview(slug))).toContain('https://example.org');
        expect(renderToStaticMarkup(await dates(slug))).toContain('Unverified demonstration exam date');
    });

    it.each([directory, engineeringCategory])('shows GATE days, independent JEE Main dates and unchanged fallback cards', async (load) => {
        const items = [exam('gate', 2027), exam('gate', 2028), exam('jee-main', 2027), exam('other-engineering', 2027)];
        vi.mocked(searchExams).mockResolvedValue({ items, total: 4, page: 1, pageSize: 12, totalPages: 1 } as unknown as Awaited<ReturnType<typeof searchExams>>);
        const html = renderToStaticMarkup(await load());
        const cards = [...html.matchAll(/<article[^>]*>(.*?)<\/article>/g)].map((match) => match[1]);
        expect(cards).toHaveLength(4);
        expect(cards[0]).toContain('Registration closed');
        for (const day of examDays) expect(cards[0]).toContain(day);
        expect(cards[0]).not.toMatch(/25 Apr 2026|13 Jun 2026|dateTime="2026-11-30"/);
        // JEE Main has its own sourced 2027 override, not the unsourced fixture dates.
        expect(cards[2]).toContain('dateTime="2026-11-26T23:50:00+05:30"');
        expect(cards[2]).toContain('dateTime="2026-11-29T23:50:00+05:30"');
        expect(cards[2]).toContain('January 20–24 and January 28, 2027');
        expect(cards[2]).not.toMatch(/25 Apr 2026|13 Jun 2026|2027-02-|Registration closed/);
        for (const card of [cards[1], cards[3]]) {
            expect(card).toMatch(/25 Apr 2026|25 April 2026/);
            expect(card).toMatch(/13 Jun 2026|13 June 2026/);
            expect(card).not.toMatch(/2027-02-|Registration closed/);
        }
    });
});
