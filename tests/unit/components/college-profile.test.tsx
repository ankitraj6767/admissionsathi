// @vitest-environment jsdom
import { act, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CollegeHero } from '@/components/colleges/college-hero';
import { CollegeTabs, collegeActiveSegment, collegeTabsGeometry } from '@/components/colleges/college-tabs';
import CollegeOverviewPage from '@/app/(public)/colleges/[slug]/page';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import facilitiesEvidence from '../../../data/verified/campus-facilities-evidence.json';
import placementEvidence from '../../../data/verified/nirf-2025-placement-evidence.json';
import type { CollegeDoc } from '@/db/models/college.model';

const selections = vi.hoisted(() => ({ pathname: '/colleges/example', courses: [] as unknown[], similar: [] as unknown[], profileOverride: {} as Partial<CollegeDoc> }));
vi.mock('next/navigation', () => ({
    usePathname: () => selections.pathname,
    useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
    notFound: () => { throw Error('not found'); },
}));
vi.mock('@/components/colleges/college-card-actions', () => ({
    CollegeCardActions: () => <button type="button">Compare</button>,
}));
vi.mock('@/services/college.service', () => ({
    getCollegeDetail: async () => ({ college: { ...profile, ...selections.profileOverride } }),
    getCollegeDetailCourses: async () => selections.courses,
    getCollegeExamLinks: async () => [],
    getCollegeOverviewLists: async () => ({ reviews: [], similar: selections.similar, rankings: [] }),
}));

const profile = {
    _id: 'fixture',
    slug: 'example',
    name: 'Example Institute of Technology and Applied Sciences',
    shortName: 'EIT',
    cityName: 'Example City',
    stateName: 'Example State',
    ownership: 'Public',
    banner: { url: 'https://images.unsplash.com/photo-test', alt: 'Example Institute of Technology and Applied Sciences campus' },
    feeRange: { currency: 'INR' },
    placement: {},
    ranking: { nirfOverall: 12 },
    rating: { overall: 0, count: 0 },
    contact: { website: 'javascript:alert(1)' },
    overviewHtml: '<p><br></p>',
    accreditation: [],
    approvals: [],
    categories: [],
    facilities: [],
    examsAccepted: [],
    isSponsored: false,
} as unknown as CollegeDoc;

const rows = [
    { _id: '1', courseName: 'B.Tech. Example', level: 'UG', durationLabel: '4 years', annualFee: 0, totalSeats: 0, provenance: { programmeSourceUrl: 'https://example.edu/programmes', admissionsUrl: 'https://example.edu/apply', retrievedOn: '2026-12-01' } },
    { _id: '2', courseName: 'Research course', level: 'PG', provenance: { programmeSourceUrl: 'javascript:alert(1)' }, admissionOpen: false },
];

beforeEach(() => {
    selections.pathname = '/colleges/example';
    selections.courses = [];
    selections.similar = [];
    selections.profileOverride = {};
});

describe('college profile', () => {
    it('shows identity, comparison and planning controls without inventing figures and labels non-seed supplied profile media', () => {
        const { container } = render(<CollegeHero college={profile} />);
        expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(profile.name);
        expect(screen.getByRole('button', { name: 'Compare' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open admission planner' })).toHaveAttribute('href', '/admission-planner');
        expect(screen.getByRole('link', { name: 'View admission details' })).toHaveAttribute('href', '/colleges/example/admissions');
        expect(screen.getByText('Institution website not recorded.')).toBeInTheDocument();
        expect(screen.getAllByText('Not recorded')).toHaveLength(2);
        expect(screen.getByText('No published reviews yet')).toBeInTheDocument();
        expect(screen.queryByText(/NIRF Overall/)).not.toBeInTheDocument();
        expect(screen.getByText(/Profile image supplied for this listing; campus identity not independently verified/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /images.unsplash.com/ })).toHaveAttribute('href', profile.banner?.url);
        expect(container.innerHTML).not.toContain('javascript:');
    });

    it('preserves genuine website, dated rankings and a recorded zero fee', () => {
        render(<CollegeHero college={{ ...profile, contact: { website: 'https://example.edu' }, feeRange: { min: 0, currency: 'INR' }, ranking: { nirfOverall: 12, year: 2026 } }} />);
        expect(screen.getByText('₹0')).toBeInTheDocument();
        expect(screen.getByText('NIRF Overall #12 · 2026')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Institution website/ })).toHaveAttribute('href', 'https://example.edu');
    });

    it('keeps all ten section links and marks only the active deep route', () => {
        selections.pathname = '/colleges/example/scholarships';
        render(<CollegeTabs base="/colleges/example" />);
        const nav = screen.getByRole('navigation', { name: 'College sections' });
        expect(within(nav).getAllByRole('link')).toHaveLength(10);
        expect(within(nav).getByRole('link', { name: 'Scholarships' })).toHaveAttribute('aria-current', 'page');
        expect(within(nav).getByRole('link', { name: 'Scholarships' })).toHaveAttribute('href', '/colleges/example/scholarships#college-section-content');
        expect(within(nav).getByRole('link', { name: 'Overview' })).not.toHaveAttribute('aria-current');
    });

    it('explains missing programme, admissions, placement and contact data rather than implying zero or closure', async () => {
        render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.getByText('No programme records published yet')).toBeInTheDocument();
        expect(screen.getByText(/Admission steps are not yet recorded/)).toBeInTheDocument();
        expect(screen.getByText(/Placement figures are not recorded/)).toBeInTheDocument();
        expect(screen.getByText('Contact details are not recorded.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Organise my deadlines →' })).toHaveAttribute('href', '/admission-planner');
    });

    it('renders one safely encoded recorded phone and mailbox, then withholds injected contacts and private website URLs', async () => {
        selections.profileOverride={contact:{phone:'+91 (11) 2659-1234 ext 123',email:'office+ug@college.edu',website:'http://college.edu/notice'}};
        const {rerender,container}=render(await CollegeOverviewPage({params:Promise.resolve({slug:'example'})}));
        expect(screen.getByRole('heading',{name:'Recorded institution contact'})).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'+91 (11) 2659-1234 ext 123'})).toHaveAttribute('href','tel:+911126591234;ext=123');
        expect(screen.getByRole('link',{name:'office+ug@college.edu'})).toHaveAttribute('href','mailto:office%2Bug@college.edu');
        expect(container.querySelector('a[href="http://college.edu/notice"]')).not.toBeNull();
        selections.profileOverride={contact:{phone:'*123#',email:'office@college.edu?bcc=private',website:'https://college.edu?token=private'}};
        rerender(await CollegeOverviewPage({params:Promise.resolve({slug:'example'})}));
        expect(container.innerHTML).not.toMatch(/bcc=private|token=private|tel:\*123#/);
        expect(screen.getByText('Contact details are not recorded.')).toBeInTheDocument();
    });

    function exactEvidenceIdentity(): Partial<CollegeDoc> {
        const fixture = facilitiesEvidence.institutions.find((institution) =>
            placementEvidence.institutions.some((row) => row.sourceId === institution.sourceId && row.rankingSource === institution.rankingSource)
            && institution.items.some((item) => item.kind === 'residence'))!;
        return {
            name: fixture.institutionName,
            cityName: fixture.city,
            stateName: fixture.state,
            status: 'published',
            isDeleted: false,
            contact: { website: fixture.officialWebsite },
            dataSourceNote: `Source (${fixture.sourceId}): ${fixture.rankingSource}. Identity reviewed.`,
        };
    }

    it('links exact source-backed historical placement and campus evidence without inferring current figures', async () => {
        selections.profileOverride = exactEvidenceIdentity();
        render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.getByRole('link', { name: 'Explore historical placement evidence →' })).toHaveAttribute('href', '/colleges/example/placements');
        expect(screen.getByRole('link', { name: 'Explore campus facility evidence →' })).toHaveAttribute('href', '/colleges/example/facilities');
        expect(screen.getByText('Housing described; check allotment')).toBeInTheDocument();
        expect(screen.queryByText(/Placement figures are not recorded/)).not.toBeInTheDocument();
        expect(screen.queryByText(/Facility details are not recorded/)).not.toBeInTheDocument();
        expect(screen.queryByText('Median package')).not.toBeInTheDocument();
        expect(screen.queryByText('Available (recorded)')).not.toBeInTheDocument();
    });

    it('gives administrator-entered content precedence and preserves recorded zero', async () => {
        selections.profileOverride = { ...exactEvidenceIdentity(), placement: { averagePackage: 0 } as CollegeDoc['placement'], facilities: ['Library'] };
        render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.getByText('₹ 0')).toBeInTheDocument();
        expect(screen.getByText('Library')).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Explore historical placement evidence →' })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Explore campus facility evidence →' })).not.toBeInTheDocument();
    });

    it('does not show fallback links for a mismatched institution identity', async () => {
        selections.profileOverride = { ...exactEvidenceIdentity(), cityName: 'Different city' };
        render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.getByText(/Placement figures are not recorded/)).toBeInTheDocument();
        expect(screen.getByText(/Facility details are not recorded/)).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Explore historical placement evidence →' })).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: 'Explore campus facility evidence →' })).not.toBeInTheDocument();
    });

    it('renders decision steps at the actual overview with scoped missing states and exact tab links', async () => {
        render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        const panel = screen.getByRole('region', { name: 'Before you apply' });
        const decision = within(panel);
        expect(decision.getByRole('list')).toBeInTheDocument();
        expect(decision.getAllByRole('listitem')).toHaveLength(4);
        expect(decision.getByText('No linked programme records in this overview')).toBeInTheDocument();
        expect(decision.getByText('No published exam links in this overview')).toBeInTheDocument();
        expect(decision.getByText('Placement figures not recorded in this overview')).toBeInTheDocument();
        for (const [label, section] of [
            ['Explore programmes', 'courses'], ['Review admissions', 'admissions'],
            ['Explore historical cutoffs', 'cutoff'], ['Review fees', 'fees'],
            ['Explore scholarships', 'scholarships'], ['Review placements', 'placements'],
        ]) {
            expect(decision.getByRole('link', { name: label })).toHaveAttribute('href', `/colleges/example/${section}#college-section-content`);
        }
        expect(decision.getByRole('link', { name: /Compare your options in the decision worksheet/ })).toHaveAttribute('href', '/college-decision');
    });

    it('distinguishes recorded programme source links and historical placement in the decision panel', async () => {
        selections.profileOverride = exactEvidenceIdentity();
        selections.courses = rows;
        const { rerender } = render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        let decision = within(screen.getByRole('region', { name: 'Before you apply' }));
        expect(decision.getByText('1 of 2 records with a source link')).toBeInTheDocument();
        expect(decision.getByText('Historical NIRF cohort evidence')).toBeInTheDocument();
        selections.profileOverride = { ...exactEvidenceIdentity(), placement: { averagePackage: 0 } as CollegeDoc['placement'] };
        rerender(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        decision = within(screen.getByRole('region', { name: 'Before you apply' }));
        expect(decision.getByText('Recorded placement information')).toBeInTheDocument();
        expect(decision.queryByText('Historical NIRF cohort evidence')).not.toBeInTheDocument();
    });

    it('does not present the decision panel for a demonstration listing', async () => {
        selections.profileOverride = { dataSourceNote: 'Demonstration data' };
        render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.queryByRole('region', { name: 'Before you apply' })).not.toBeInTheDocument();
    });

    it('shows source coverage and preserves zero seats and fees in the responsive overview cards', async () => {
        selections.courses = rows;
        const { container } = render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.getByText(/2 published programme records · 1 with a recorded programme source/)).toBeInTheDocument();
        expect(screen.getByText('₹ 0')).toBeInTheDocument();
        expect(screen.getByText('0')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Programme source/ })).toHaveAttribute('href', 'https://example.edu/programmes');
        expect(screen.getByText('Programme source not recorded')).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
    });

    it('exposes course levels, source links and an unknown admissions state without reporting it closed', async () => {
        selections.courses = rows;
        const { container } = render(await CollegeCoursesPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.getByRole('navigation', { name: 'Programme levels' })).toBeInTheDocument();
        expect(screen.getByText(/2 published programme records across 2 levels · 1 with a recorded programme source/)).toBeInTheDocument();
        expect(screen.getAllByText('Check admissions')).toHaveLength(1);
        expect(screen.getAllByText('Reported closed')).toHaveLength(1);
        expect(screen.getAllByText('₹0')).toHaveLength(1);
        expect(screen.getByRole('link', { name: /Admissions source/ })).toHaveAttribute('href', 'https://example.edu/apply');
        expect(container.innerHTML).not.toContain('javascript:');
        expect(container.querySelectorAll('#programme-1')).toHaveLength(1);
        expect(screen.getByRole('article',{name:'B.Tech. Example'})).toHaveAttribute('tabindex','-1');
        expect(screen.getByRole('article',{name:'B.Tech. Example'})).toHaveAttribute('id','programme-1');
        expect(screen.getByRole('article',{name:'Research course'})).toHaveAttribute('aria-labelledby','programme-2-title');
        for(const target of container.querySelectorAll('[id^="programme-level-"][role="region"]')){
            expect(target).toHaveAttribute('tabindex','-1');
            expect(document.getElementById(target.getAttribute('aria-labelledby')!)).not.toBeNull();
        }
    });

    it('keeps distinct focus targets for similarly labelled programme records',async()=>{
        selections.courses=[...rows,{...rows[1],_id:'3',durationLabel:'2 years'}];
        const {container}=render(await CollegeCoursesPage({params:Promise.resolve({slug:'example'})}));
        const similar=screen.getAllByRole('article',{name:'Research course'});
        expect(similar).toHaveLength(2);
        expect(similar.map(node=>node.id)).toEqual(['programme-2','programme-3']);
        for(const node of similar){
            expect(node).toHaveAttribute('tabindex','-1');
            expect(container.querySelector('#'+node.id+'-title')).toHaveTextContent('Research course');
        }
    });

    it('does not apply INR to a foreign or unknown annual fee, and keeps exact recorded zero', async () => {
        const { rerender, unmount } = render(<CollegeHero college={{...profile, feeRange: { min: 1234.5, currency: 'USD' }}} />);
        expect(screen.getByText(/US\$1,234.5|\$1,234.5/)).toBeInTheDocument();
        rerender(<CollegeHero college={{...profile, feeRange: { min: 1234, currency: '' }}} />);
        expect(screen.getByText('1,234 (currency not recorded)')).toBeInTheDocument();
        expect(screen.queryByText('₹ 1,234')).toBeNull();
        unmount();
        selections.profileOverride = { feeRange: { min: 1234.5, max: 0, currency: 'USD' }, hostelAvailable: false };
        selections.similar = [{ _id: 'similar', slug: 'similar', name: 'Similar college', cityName: 'A', stateName: 'B', feeRange: { min: 987 } }];
        render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        expect(screen.getByText(/US\$1,234.5|\$1,234.5/)).toBeInTheDocument();
        expect(screen.getByText(/US\$0|\$0/)).toBeInTheDocument();
        expect(screen.getByText(/987 \(currency not recorded\)/)).toBeInTheDocument();
        expect(screen.getByText('Availability not confirmed')).toBeInTheDocument();
    });

    it('shows only overview anchors that actually exist, with conditional sections omitted', async () => {
        const { container } = render(await CollegeOverviewPage({ params: Promise.resolve({ slug: 'example' }) }));
        const nav = screen.getByRole('navigation', { name: 'Jump within college overview' });
        expect(within(nav).queryByRole('link', { name: 'Rankings' })).not.toBeInTheDocument();
        expect(within(nav).queryByRole('link', { name: 'FAQs' })).not.toBeInTheDocument();
        for (const link of within(nav).getAllByRole('link')) {
            expect(container.querySelector(link.getAttribute('href')!)).toBeInTheDocument();
        }
    });

    it('uses exact nested segment matching and disables sticky treatment on short viewports', () => {
        expect(collegeActiveSegment('/colleges/example/courses/', '/colleges/example')).toBe('courses');
        expect(collegeActiveSegment('/colleges/examples/courses', '/colleges/example')).toBe('');
        expect(collegeTabsGeometry(100, 64, 640, 96)).toEqual({ top: 100, anchorMargin: 80 });
        expect(collegeTabsGeometry(140, 64, 390, 96)).toEqual({ top: null, anchorMargin: 56 });
        expect(collegeTabsGeometry(0, 64, 640, 96)).toEqual({ top: null, anchorMargin: 12 });
    });

    it('updates measured rail positioning and anchor margin when a header resizes', () => {
        const callbacks: ResizeObserverCallback[] = [];
        let headerHeight = 100;
        const spy = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function(this: HTMLElement) {
            const height = this.hasAttribute('data-public-site-header') ? headerHeight : this.id === 'college-sections' ? 64 : 0;
            return { height, top: 0, bottom: height, left: 0, right: 320, width: 320, x: 0, y: 0, toJSON() {} };
        });
        class MockResizeObserver {
            constructor(callback: ResizeObserverCallback) { callbacks.push(callback); }
            observe() {}
            unobserve() {}
            disconnect() {}
        }
        vi.stubGlobal('ResizeObserver', MockResizeObserver);
        const previous = document.documentElement.style.scrollPaddingTop;
        document.documentElement.style.scrollPaddingTop = '96px';
        try {
            const { container } = render(<><header data-public-site-header /><div data-college-profile><CollegeTabs base="/colleges/example" /></div></>);
            const nav = screen.getByRole('navigation', { name: 'College sections' });
            expect(nav).toHaveStyle({ top: '100px' });
            expect(container.querySelector<HTMLElement>('[data-college-profile]')?.style.getPropertyValue('--college-profile-anchor-margin')).toBe('80px');
            headerHeight = 125;
            act(() => callbacks.forEach(fn => fn([], {} as ResizeObserver)));
            expect(nav).toHaveStyle({ top: '125px' });
            expect(container.querySelector<HTMLElement>('[data-college-profile]')?.style.getPropertyValue('--college-profile-anchor-margin')).toBe('105px');
        } finally {
            spy.mockRestore();
            vi.unstubAllGlobals();
            document.documentElement.style.scrollPaddingTop = previous;
        }
    });
});
