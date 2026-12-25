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
const admitCard = (slug: string) => ExamSectionPage({ params: Promise.resolve({ slug, section: 'admit-card' }) });
const ailetCityNotice = 'https://nationallawuniversitydelhi.in/notification/20261112012500.pdf';
const searchParams = Promise.resolve({});
const directory = () => ExamsPage({ searchParams });
const lawCategory = () => ExamsByCategoryPage({ params: Promise.resolve({ slug: 'law' }), searchParams });

const cases = [
    ['clat', 'https://consortiumofnlus.ac.in/clat-2027/', '2026-11-07T23:59:00+05:30', '2026-11-21T10:00:00+05:30', '2026-12-06T13:30:00+05:30', '2026-12-06T14:00:00+05:30', '54157.pdf', '29301.pdf'],
    ['ailet', 'https://nationallawuniversitydelhi.in/', '2026-11-13T23:59:00+05:30', '2026-11-24T11:00:00+05:30', '2026-12-13T13:30:00+05:30', '2026-12-13T14:00:00+05:30', 'AILET_2027_Admit_Card_Notification.pdf', 'AILET_2027_Extension.pdf'],
] as const;

describe('verified 2027 law exam dates', () => {
    it.each(cases)('replaces stale dates and official links only on the 2027 %s overview and schedule', async (slug, portal, registration, opens, downloadDeadline, sitting, notice, extension) => {
        mockDetail(slug, 2027);
        for (const load of [overview, dates]) {
            const html = renderToStaticMarkup(await load(slug));
            for (const expected of [portal, registration, opens, downloadDeadline, sitting, notice, extension]) {
                expect(html).toContain(expected);
            }
            expect(html).not.toMatch(/example\.org|Unverified demonstration|2026-06-13|indicative demonstration values/);
            expect(html).not.toContain(slug === 'ailet' ? '2026-12-06T13:30:00+05:30' : '2026-12-13T13:30:00+05:30');
        }
    });

    it('shows the AILET replacement city with the official notice and individual reporting instructions', async () => {
        mockDetail('ailet', 2027);
        for (const load of [overview, dates, admitCard]) {
            const html = renderToStaticMarkup(await load('ailet'));
            expect(html).toContain('Cuttack, Odisha, replaces Bhubaneswar.');
            expect(html).toContain('venue address and reporting time printed on your admit card');
            expect(html).toContain(`href="${ailetCityNotice}"`);
        }
        const html = renderToStaticMarkup(await admitCard('ailet'));
        expect(html).toContain('Download Admit Card');
        expect(html).toContain('2026-11-24T11:00:00+05:30');
        // NLU Delhi's official AILET notice confirms the 13 December download deadline.
        expect(html).toContain('2026-12-13T13:30:00+05:30');
        expect(html).not.toContain('2026-12-06T13:30:00+05:30');
        expect(html).toContain('2026-12-13T14:00:00+05:30');
        expect(html).not.toMatch(/clat-2027\/pg-instructions|download deadline is not your reporting time/);
    });

    it('shows CLAT UG and PG download steps, the official download window and the standard sitting', async () => {
        mockDetail('clat', 2027);
        const html = renderToStaticMarkup(await admitCard('clat'));
        expect(html).toContain('Registered UG and PG candidates');
        expect(html).toContain('Download Admit Card');
        expect(html).toContain('2026-11-21T10:00:00+05:30');
        expect(html).toContain('2026-12-06T13:30:00+05:30');
        expect(html).toContain('2026-12-06T14:00:00+05:30');
        expect(html).toContain('6 Dec 2026, 2–4 PM IST');
        expect(html).toContain('https://consortiumofnlus.ac.in/clat-2027/');
        expect(html).toContain('Attachment_c257b3f8ebd4418cb494aac198f3ef42_54157.pdf');
        expect(html).toContain('href="https://clat2027.consortiumofnlus.ac.in/clat-2027/ug-instructions.html"');
        expect(html).toContain('href="https://clat2027.consortiumofnlus.ac.in/clat-2027/pg-instructions.html"');
        expect(html).toContain('Use the venue and reporting time on your admit card; the download deadline is not your reporting time.');
        expect(html).not.toMatch(/when available|Cuttack|20261112012500/);
        expect(renderToStaticMarkup(await dates('clat'))).not.toMatch(/Cuttack|20261112012500/);
    });

    it.each([['clat', 2028], ['ailet', 2026], ['another-exam', 2027]] as const)('preserves fallback for %s %s', async (slug, year) => {
        mockDetail(slug, year);
        expect(renderToStaticMarkup(await overview(slug))).toContain('https://example.org');
        expect(renderToStaticMarkup(await dates(slug))).toContain('Unverified demonstration exam date');
        expect(renderToStaticMarkup(await admitCard(slug))).not.toMatch(/20261112012500|54157\.pdf|Cuttack/);
    });

    it.each([directory, lawCategory])('renders independent law and JEE dates while preserving unrelated fallback cards', async (load) => {
        const items = [exam('clat', 2027), exam('ailet', 2027), exam('clat', 2028), exam('jee-main', 2027), exam('other-law', 2027)];
        vi.mocked(searchExams).mockResolvedValue({ items, total: 5, page: 1, pageSize: 12, totalPages: 1 } as unknown as Awaited<ReturnType<typeof searchExams>>);
        const html = renderToStaticMarkup(await load());
        const cards = [...html.matchAll(/<article[^>]*>(.*?)<\/article>/g)].map((match) => match[1]);
        expect(cards).toHaveLength(5);
        cases.forEach(([, , registration, , , sitting], i) => {
            expect(cards[i]).toContain(registration);
            expect(cards[i]).toContain(sitting);
            expect(cards[i]).not.toMatch(/25 Apr 2026|13 Jun 2026/);
        });
        expect(cards[0]).not.toContain('2026-12-13T14:00:00+05:30');
        expect(cards[1]).not.toContain('2026-12-06T14:00:00+05:30');
        // The independent JEE Main override must survive law schedule rendering.
        expect(cards[3]).toContain('dateTime="2026-11-26T23:50:00+05:30"');
        expect(cards[3]).toContain('dateTime="2026-11-29T23:50:00+05:30"');
        expect(cards[3]).toContain('January 20–24 and January 28, 2027');
        expect(cards[3]).not.toMatch(/25 Apr 2026|13 Jun 2026|2026-12-0?6T14:00:00|2026-12-13T14:00:00/);
        for (const card of [cards[2], cards[4]]) {
            expect(card).toMatch(/25 Apr 2026|25 April 2026/);
            expect(card).toMatch(/13 Jun 2026|13 June 2026/);
            expect(card).not.toMatch(/2026-12-0?6T14:00:00|2026-12-13T14:00:00/);
        }
    });
});
