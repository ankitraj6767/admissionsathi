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
        conductingBody: 'Test authority', applicationFee: { general: 2200, reserved: 2200 }, applicationProcessHtml: '<p>Stale application text</p>', officialWebsite: 'https://example.org',
        registrationEnd: new Date('2026-04-25T00:00:00Z'), examDateFrom: new Date('2026-06-13T00:00:00Z'),
        eligibilityHtml: '<p>Stale eligibility sample</p>',
        patternHtml: '<p>Stale pattern sample</p>',
        faqs: [{ question: 'Stale FAQ sample', answer: 'Stale answer sample' }],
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
const managementCategory = () => ExamsByCategoryPage({ params: Promise.resolve({ slug: 'management' }), searchParams });


describe('verified XAT 2027 schedule', () => {
    it.each([overview, dates, application])('shows the same official schedule without a fabricated cutoff', async (load) => {
        mockDetail('xat', 2027);
        const html = renderToStaticMarkup(await load('xat'));
        for (const value of [
            'dateTime="2026-07-15"', 'dateTime="2026-12-06"', 'dateTime="2026-12-20"',
            '20 Dec 2026 (tentative)', 'dateTime="2027-01-03T14:00:00+05:30"', '2–5 PM IST',
            'without a cutoff time', 'href="https://xatonline.in/"',
            'href="https://xatonline.in/assets/pdf/xat-bulletin-2027.pdf"',
        ]) expect(html).toContain(value);
        expect(html).not.toMatch(/2026-12-06T|Unverified demonstration|2026-06-13|example[.]org|indicative demonstration values|Stale application text/);
    });

    it('replaces the incorrect base fee only for the current XAT cycle', async () => {
        mockDetail('xat', 2027);
        const details = renderToStaticMarkup(await overview('xat'));
        const page = renderToStaticMarkup(await application('xat'));
        for (const html of [details, page]) {
            expect(html).toMatch(/2,300/);
            expect(html).not.toMatch(/2,200/);
        }
        expect(page).toContain('₹200 per selected XLRI programme');
        mockDetail('xat', 2028);
        expect(renderToStaticMarkup(await application('xat'))).toContain('2,200');
    });

    it.each([['xat', 2028], ['other', 2027]] as const)('preserves unrelated dates for %s %s', async (slug, year) => {
        mockDetail(slug, year);
        expect(renderToStaticMarkup(await overview(slug))).toContain('https://example.org');
        expect(renderToStaticMarkup(await dates(slug))).toContain('Unverified demonstration exam date');
    });

    it.each([directory, managementCategory])('keeps XAT dates separate from unverified MAT dates and unrelated fallbacks', async (load) => {
        const items = [exam('xat', 2027), exam('xat', 2028), exam('mat', 2027), exam('other-management', 2027)];
        vi.mocked(searchExams).mockResolvedValue({ items, total: 4, page: 1, pageSize: 12, totalPages: 1 } as unknown as Awaited<ReturnType<typeof searchExams>>);
        const html = renderToStaticMarkup(await load());
        const cards = [...html.matchAll(/<article[^>]*>(.*?)<\/article>/g)].map((match) => match[1]);
        expect(cards).toHaveLength(4);
        expect(cards[0]).toContain('dateTime="2026-12-06"');
        expect(cards[0]).toContain('dateTime="2027-01-03T14:00:00+05:30"');
        expect(cards[0]).not.toMatch(/25 Apr 2026|13 Jun 2026/);
        // AIMA's published schedule is for December 2026, not the 2027 cycle.
        // Both date fields on the MAT 2027 card must withhold unsourced values.
        expect(cards[2]).toMatch(/Registration ends<\/dt><dd[^>]*>Not verified<\/dd>/);
        expect(cards[2]).toMatch(/Exam date<\/dt><dd[^>]*>Not verified<\/dd>/);
        expect(cards[2]).not.toMatch(/25 Apr 2026|13 Jun 2026|2026-12-06|2027-01-03|2026-12-(14|20|21|27)/);
        for (const card of [cards[1], cards[3]]) {
            expect(card).toMatch(/25 Apr 2026|25 April 2026/);
            expect(card).toMatch(/13 Jun 2026|13 June 2026/);
            expect(card).not.toMatch(/2026-12-06|2027-01-03/);
        }
    });
});

describe('official XAT 2027 applicant guidance', () => {
    it('uses sourced rules on overview and uses the same FAQ content in structured data', async () => {
        mockDetail('xat', 2027);
        const html = renderToStaticMarkup(await overview('xat'));
        for (const expected of ['11 June 2027', 'three years', '₹200 per selected XLRI programme', '12 unanswered Part 1', '0.10', 'still says eight', '/faq.php', 'xat-2027-overview.pdf', 'FAQPage']) expect(html).toContain(expected);
        expect(html).not.toMatch(/Stale (eligibility|pattern|FAQ|answer) sample/);
        const script = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((x) => JSON.parse(x[1]));
        const graph = script.flatMap((x) => x['@graph'] ?? [x]);
        const faq = graph.find((x) => x['@type'] === 'FAQPage');
        expect(faq.mainEntity.map((item: { acceptedAnswer: { text: string } }) => item.acceptedAnswer.text)).toEqual(expect.arrayContaining([expect.stringContaining('12 unanswered Part 1'), expect.stringContaining('11 June 2027')]));
    });

    it.each([['eligibility', '11 June 2027'], ['pattern', '12 unanswered Part 1'], ['application', '₹200 per selected XLRI programme']])('replaces stale copy on %s', async (section, expected) => {
        mockDetail('xat', 2027);
        const html = renderToStaticMarkup(await ExamSectionPage({ params: Promise.resolve({ slug: 'xat', section }) }));
        expect(html).toContain(expected);
        expect(html).not.toMatch(/Stale (eligibility|pattern) sample|Stale application text/);
    });

    it('does not apply 2027 eligibility or marking rules to the adjacent XAT cycle', async () => {
        mockDetail('xat', 2028);
        for (const section of ['eligibility', 'pattern']) {
            const html = renderToStaticMarkup(await ExamSectionPage({ params: Promise.resolve({ slug: 'xat', section }) }));
            expect(html).toContain(`Stale ${section} sample`);
            expect(html).not.toMatch(/11 June 2027|12 unanswered Part 1/);
        }
    });
});
