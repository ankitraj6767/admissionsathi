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

vi.mock('@/db/repositories/exam.repository', () => ({ getExamBySlug: vi.fn(), findExamIdBySlug: vi.fn().mockResolvedValue('synthetic-exam') }));
vi.mock('@/services/geo.service', () => ({ getFeaturedStateLinks: vi.fn().mockResolvedValue([]) }));
vi.mock('@/services/exam.service', () => ({ getExamDetail: vi.fn() }));
vi.mock('@/services/college.service', async (original) => ({
    resolveCollegeFilters: vi.fn((await original<typeof import('@/services/college.service')>()).resolveCollegeFilters), searchColleges: vi.fn(), COLLEGE_SORTS: [],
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

// Expected names and routes independently captured from the public CAT/XAT lists.
const demo = [
    ['rockhaven-university-faridabad', 'Rockhaven University'],
    ['kingsbridge-university-dehradun', 'Kingsbridge University'],
    ['beaconvale-university-vadodara', 'Beaconvale University'],
    ['sunridge-university-bengaluru', 'Sunridge University'],
    ['sablewood-university-mumbai', 'Sablewood University'],
    ['copperfield-university-noida', 'Copperfield University'],
    ['cedar-valley-university-indore', 'Cedar Valley University'],
    ['crestview-institute-of-management-mumbai', 'Crestview Institute of Management'],
    ['rosewood-business-school-gurugram', 'Rosewood Business School'],
    ['elmvale-business-school-bengaluru', 'Elmvale Business School'],
    ['crownmere-institute-of-management-studies-pune', 'Crownmere Institute of Management Studies'],
].map(([slug, name], n) => ({ slug, name, _id: 'synthetic-demo-' + n }));
const kept = [
    { slug: 'curated-management-record', name: 'Curated Management College', _id: 'curated' },
    { slug: demo[7].slug, name: 'Corrected independently curated college', _id: 'corrected' },
    { slug: 'independent-crestview-directory-record', name: demo[7].name, _id: 'independent' },
];
const matches = (slug: string) => slug === 'xat' ? demo.slice(7) : demo;
let matchesInDb = demo;
let curatedInDb = kept;

function setExam(slug: string, examYear: number) {
    matchesInDb = matches(slug);
    const row = {
        _id: 'synthetic-exam', slug, examYear, name: slug.toUpperCase(), shortName: slug.toUpperCase(),
        category: 'Law', level: 'UG', acceptedByCollegeCount: 999,
        conductingBody: 'Synthetic organizer', officialWebsite: 'https://example.org',
        registrationEnd: new Date('2026-04-25T00:00:00Z'), examDateFrom: new Date('2026-06-13T00:00:00Z'),
    };
    vi.mocked(getExamBySlug).mockResolvedValue(row as unknown as NonNullable<Awaited<ReturnType<typeof getExamBySlug>>>);
    vi.mocked(getExamDetail).mockResolvedValue({
        exam: row, dates: [], colleges: { items: [...matchesInDb, ...curatedInDb] }, papers: [], articles: [], predictors: [],
    } as unknown as Awaited<ReturnType<typeof getExamDetail>>);
    return { params: Promise.resolve({ slug }), searchParams: Promise.resolve({ exam: slug }) };
}

beforeEach(() => {
    vi.clearAllMocks();
    curatedInDb = kept;
    vi.mocked(searchColleges).mockImplementation(async (filter) => {
        const where = buildCollegeFilter(filter);
        const items = [...matchesInDb, ...curatedInDb].filter((row) =>
            !(where.$nor ?? []).some((pair) => row.slug === pair.slug && row.name === pair.name));
        return { items, total: items.length, page: 1, pageSize: 12, totalPages: Math.ceil(items.length / 12) } as unknown as Awaited<ReturnType<typeof searchColleges>>;
    });
});

const cases = [
    ['cat', 'https://iimidr.ac.in/programmes/academic-programmes/post-graduate-programme-in-management-pgp/pgp-indore-admissions-details/'],
    ['xat', 'https://xatonline.in/'],
] as const;

describe('CAT/XAT college information', () => {
    it.each(cases)('%s filters known fixtures before pagination and preserves independent records', async (slug, official) => {
        const props = setExam(slug, 2027);
        for (const page of [Overview(props), CollegeByExam(props), Colleges(props)]) {
            const html = renderToStaticMarkup(await page);
            expect(html).toContain(official);
            // The entirely unrelated record that shares the demo name must survive.
            for (const row of matches(slug).filter((row) => row !== demo[7])) expect(html).not.toContain(row.name);
            expect(html).toContain('Curated Management College');
            expect(html).toContain('Corrected independently curated college');
            expect(html).toContain('independent-crestview-directory-record');
            expect(html).not.toContain('999');
            expect(html).not.toContain('Colleges accepting');
        }
        expect(vi.mocked(searchColleges).mock.calls.map(([query]) => query.excludeManagementDemo)).toEqual([slug, slug]);
        const meta = await collegeExamMetadata(props);
        expect(meta.title).toBe(`${slug.toUpperCase()} College Information — Official Sources`);
    });

    it.each(cases)('%s gives the official source when only demo data exists', async (slug, official) => {
        curatedInDb = [];
        const props = setExam(slug, 2027);
        for (const page of [Overview(props), CollegeByExam(props), Colleges(props)]) {
            const html = renderToStaticMarkup(await page);
            expect(html).toContain(official);
            for (const row of matches(slug)) expect(html).not.toContain(row.name);
            expect(html).not.toContain('999');
            expect(html).not.toContain('View all →');
        }
    });

    it.each(cases)('%s combines the exact identities with existing filter attributes', (slug) => {
        const query = buildCollegeFilter({ examId: 'synthetic-exam', excludeManagementDemo: slug, stateId: 'state' });
        expect(query).toEqual({ status: 'published', examsAccepted: 'synthetic-exam', state: 'state',
            $nor: expect.arrayContaining([DEMO_COLLEGE_FINGERPRINT, ...matches(slug).map(({ slug, name }) => ({ slug, name }))]) });
        expect(query.$nor).toHaveLength(matches(slug).length + 1);
        expect(buildCollegeFilter({ examId: 'other' }).$nor).toEqual([DEMO_COLLEGE_FINGERPRINT]);
        expect(buildCollegeFilter({ excludeManagementDemo: slug }).$nor).toEqual([DEMO_COLLEGE_FINGERPRINT]);
    });

    it('preserves the existing behavior of unrelated exam results', async () => {
        const props = setExam('other-exam', 2027);
        const html = renderToStaticMarkup(await Overview(props));
        expect(html).toContain(demo[0].name);
        expect(html).toContain('999');
        expect(html).not.toContain('Official admissions information');
        expect((await resolveCollegeFilters({ exam: 'other-exam' })).excludeManagementDemo).toBeUndefined();
    });
});
