import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Overview from '@/app/(public)/exams/[slug]/page';
import CollegeByExam, { generateMetadata as collegeExamMetadata } from '@/app/(public)/filtered/colleges/exam/[slug]/page';
import Colleges from '@/app/(public)/filtered/colleges/page';
import { buildCollegeFilter } from '@/db/repositories/college.repository';
import { DEMO_COLLEGE_FINGERPRINT } from '@/config/demo-catalog';
import { getExamBySlug } from '@/db/repositories/exam.repository';
import { getExamDetail } from '@/services/exam.service';
import { resolveCollegeFilters, searchColleges } from '@/services/college.service';

vi.mock('@/db/repositories/exam.repository', () => ({ getExamBySlug: vi.fn() }));
vi.mock('@/services/geo.service', () => ({ getFeaturedStateLinks: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/exam.service', () => ({ getExamDetail: vi.fn() }));
vi.mock('@/services/college.service', () => ({
    resolveCollegeFilters: vi.fn(), searchColleges: vi.fn(), COLLEGE_SORTS: [],
    buildCollegeFilterGroups: vi.fn().mockResolvedValue([]),
    getCollegeFacets: vi.fn().mockResolvedValue({ categories: [{ value: 'law', label: 'Law', count: 7 }] }),
}));
vi.mock('@/components/exams/exam-tabs', () => ({ ExamTabs: () => null }));
vi.mock('@/components/analytics/view-count-tracker', () => ({ ViewCountTracker: () => null }));
vi.mock('@/components/search/search-box', () => ({ SearchBox: () => null }));
vi.mock('@/components/shared/filter-panel', () => ({ FilterPanel: () => null }));
vi.mock('@/components/shared/sort-select', () => ({ SortSelect: () => null }));
vi.mock('@/components/colleges/college-card', () => ({
    toCollegeCard: (college: { _id: string; name: string; slug: string }) => ({ ...college, id: college._id }),
    CollegeCard: ({ college }: { college: { name: string; slug: string } }) => <a href={`/colleges/${college.slug}`}>{college.name}</a>,
}));

const demo = [
    ['riverdale-national-law-college-new-delhi', 'Riverdale National Law College'],
    ['thornbury-law-school-chandigarh', 'Thornbury Law School'],
    ['ivyholt-college-of-law-kolkata', 'Ivyholt College of Law'],
    ['larkspur-university-prayagraj', 'Larkspur University'],
    ['sablewood-university-mumbai', 'Sablewood University'],
    ['copperfield-university-noida', 'Copperfield University'],
    ['cedar-valley-university-indore', 'Cedar Valley University'],
].map(([slug, name], n) => ({ slug, name, _id: 'synthetic-demo-' + n }));
const kept = [
    { slug: 'curated-law-record', name: 'Curated Law College', _id: 'curated' },
    { slug: demo[0].slug, name: 'Corrected independently curated college', _id: 'corrected' },
    { slug: 'independent-riverdale-directory-record', name: demo[0].name, _id: 'independent' },
];

function setExam(slug: string, examYear: number) {
    const row = {
        _id: 'synthetic-exam', slug, examYear, name: slug.toUpperCase(), shortName: slug.toUpperCase(),
        category: 'Law', level: 'UG', acceptedByCollegeCount: 999,
        conductingBody: 'Synthetic organizer', officialWebsite: 'https://example.org',
        registrationEnd: new Date('2026-04-25T00:00:00Z'), examDateFrom: new Date('2026-06-13T00:00:00Z'),
    };
    vi.mocked(getExamBySlug).mockResolvedValue(row as unknown as NonNullable<Awaited<ReturnType<typeof getExamBySlug>>>);
    vi.mocked(getExamDetail).mockResolvedValue({
        exam: row, dates: [], colleges: { items: [...demo, ...kept] }, papers: [], articles: [], predictors: [],
    } as unknown as Awaited<ReturnType<typeof getExamDetail>>);
    return { params: Promise.resolve({ slug }), searchParams: Promise.resolve({ exam: slug }) };
}

beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(resolveCollegeFilters).mockImplementation(async (query, overrides) => ({
        examId: query.exam ? 'synthetic-exam' : undefined, page: 1, pageSize: 12, ...overrides,
    }));
    vi.mocked(searchColleges).mockImplementation(async (filter) => {
        const where = buildCollegeFilter(filter);
        const items = [...demo, ...kept].filter((row) =>
            !(where.$nor ?? []).some((pair) => row.slug === pair.slug && row.name === pair.name));
        return { items, total: 999, page: 1, pageSize: 12, totalPages: 2 } as unknown as Awaited<ReturnType<typeof searchColleges>>;
    });
});

const cases = [
    ['clat', '2026-12-06T14:00:00+05:30', ['https://consortiumofnlus.ac.in/clat-2027/participating_universities.html',
        'https://consortiumofnlus.ac.in/clat-2027/affiliates.html']],
    ['ailet', '2026-12-13T14:00:00+05:30', ['https://nationallawuniversitydelhi.in/']],
] as const;

describe('exact 2027 law college surfaces', () => {
    it.each(cases)('%s overview, dedicated page and exam-filtered directory show official sources without demo acceptance counts', async (slug, date, official) => {
        const props = setExam(slug, 2027);
        for (const [route, page] of [
            ['overview', Overview(props)], ['dedicated', CollegeByExam(props)], ['filtered', Colleges(props)],
        ] as const) {
            const html = renderToStaticMarkup(await page);
            for (const href of official) expect(html).toContain(href);
            for (const row of demo.slice(1)) expect(html).not.toContain(row.name);
            expect(html).not.toContain(`/colleges/${demo[0].slug}\">Riverdale`);
            expect(html).toContain('Curated Law College');
            expect(html).toContain('Corrected independently curated college');
            expect(html).toContain('independent-riverdale-directory-record');
            expect(html).not.toContain('999');
            expect(html).not.toContain('Colleges accepting');
            if (route === 'filtered') expect(html).toContain('aria-label="Next page"');
            else expect(html).toContain(date);
        }
        expect(vi.mocked(searchColleges).mock.calls.map(([query]) => query.excludeLaw2027Demo)).toEqual([true, true]);
        const meta = await collegeExamMetadata(props);
        expect(meta.title).toBe(`${slug.toUpperCase()} 2027 College Information — Official Sources`);
    });

    it.each([['clat', 2026], ['ailet', 2028], ['other-exam', 2027]] as const)('preserves neighboring %s %s behavior', async (slug, year) => {
        const props = setExam(slug, year);
        for (const page of [Overview(props), CollegeByExam(props), Colleges(props)]) {
            const html = renderToStaticMarkup(await page);
            expect(html).toContain(demo[0].name);
            expect(html).toContain('999');
            expect(html).not.toContain('Official 2027 college information');
        }
        expect(vi.mocked(searchColleges).mock.calls.every(([query]) => !query.excludeLaw2027Demo)).toBe(true);
    });

    it('matches complete pairs on the scoped query before pagination without changing other filters', () => {
        const query = buildCollegeFilter({ examId: 'synthetic-exam', excludeLaw2027Demo: true, stateId: 'state' });
        expect(query).toEqual({ status: 'published', examsAccepted: 'synthetic-exam', state: 'state',
            $nor: [DEMO_COLLEGE_FINGERPRINT, ...demo.map(({ slug, name }) => ({ slug, name }))] });
        expect(buildCollegeFilter({ examId: 'other' }).$nor).toEqual([DEMO_COLLEGE_FINGERPRINT]);
        expect(buildCollegeFilter({ excludeLaw2027Demo: true }).$nor).toEqual([DEMO_COLLEGE_FINGERPRINT]);
    });
});
