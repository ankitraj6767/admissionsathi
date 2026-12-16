import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ExamDetailPage from '@/app/(public)/exams/[slug]/page';
import ExamSectionPage from '@/app/(public)/exams/[slug]/[section]/page';
import ExamsPage from '@/app/(public)/filtered/exams/page';
import ExamsByCategoryPage from '@/app/(public)/filtered/exams/category/[slug]/page';
import { getExamDetail, searchExams } from '@/services/exam.service';
import { hasEngineering2027ScheduleRow } from "@/config/engineering-2027";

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
        conductingBody: 'Test authority', applicationFee: { general: 2200, reserved: 2200 }, applicationProcessHtml: '<p>Stale application text</p>', officialWebsite: 'https://example.org',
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
const application = (slug: string) => ExamSectionPage({ params: Promise.resolve({ slug, section: 'application' }) });
const searchParams = Promise.resolve({});
const directory = () => ExamsPage({ searchParams });
const engineeringCategory = () => ExamsByCategoryPage({ params: Promise.resolve({ slug: 'engineering' }), searchParams });

describe('sourced engineering 2027 schedules', () => {
    it.each([overview, dates, application])('shows the date-only JEE Advanced announcement', async (load) => {
        mockDetail('jee-advanced', 2027);
        const html = renderToStaticMarkup(await load('jee-advanced'));
        expect(html).toContain('dateTime="2027-05-23"');
        expect(html).toContain('https://jeeadv.ac.in/documents/JEEAdv2027PressRelease.pdf');
        expect(html).toContain('have not been announced');
        expect(html).not.toMatch(/2027-05-23T|Unverified demonstration|2026-06-13|example[.]org|2,200|Stale application text/);
    });

    it.each([overview, dates, application])('shows BITSAT opening month as tentative without an exact date or fee', async (load) => {
        mockDetail('bitsat', 2027);
        const html = renderToStaticMarkup(await load('bitsat'));
        expect(html).toContain('December 2026 (tentative)');
        expect(html).toContain('https://admissions.bits-pilani.ac.in/FD/FD.html');
        expect(html).toContain('Not announced');
        expect(html).not.toMatch(/dateTime=|Unverified demonstration|2026-06-13|example[.]org|2,200|Stale application text/);
    });

    it.each([directory, engineeringCategory])('keeps the directory cards consistent without altering other cycles', async (load) => {
        const items = [exam('jee-advanced', 2027), exam('bitsat', 2027), exam('bitsat', 2028), exam('other', 2027)];
        vi.mocked(searchExams).mockResolvedValue({ items, total: 4, page: 1, pageSize: 12, totalPages: 1 } as unknown as Awaited<ReturnType<typeof searchExams>>);
        const html = renderToStaticMarkup(await load());
        const cards = [...html.matchAll(/<article[^>]*>(.*?)<\/article>/g)].map((match) => match[1]);
        expect(cards).toHaveLength(4);
        expect(cards[0]).toContain('dateTime="2027-05-23"');
        expect(cards[0]).toContain('Not announced');
        expect(cards[1]).toContain('December 2026 (tentative)');
        expect(cards[1]).toContain('Not announced');
        expect(cards[1]).not.toMatch(/dateTime=|13 Jun 2026/);
        for (const card of cards.slice(2)) expect(card).toContain('25 Apr 2026');
    });

    it('leaves other public exam sections and years intact', async () => {
        mockDetail('bitsat', 2028);
        expect(renderToStaticMarkup(await overview('bitsat'))).toContain('https://example.org');
        expect(renderToStaticMarkup(await dates('bitsat'))).toContain('Unverified demonstration exam date');
        expect(renderToStaticMarkup(await application('bitsat'))).toContain('Stale application text');
    });

    it('withholds superseded homepage rows only for the two exact cycles', () => {
        for (const examShortName of ['JEE Advanced', 'BITSAT']) {
            expect(hasEngineering2027ScheduleRow({ examShortName, examYear: 2027 })).toBe(true);
            expect(hasEngineering2027ScheduleRow({ examShortName, examYear: 2026 })).toBe(false);
            expect(hasEngineering2027ScheduleRow({ examShortName, examYear: 2028 })).toBe(false);
        }
        expect(hasEngineering2027ScheduleRow({ examShortName: 'JEE Main', examYear: 2027 })).toBe(false);
    });
});
