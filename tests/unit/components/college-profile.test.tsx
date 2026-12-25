// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CollegeHero } from '@/components/colleges/college-hero';
import { CollegeTabs } from '@/components/colleges/college-tabs';
import CollegeOverviewPage from '@/app/(public)/colleges/[slug]/page';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
import type { CollegeDoc } from '@/db/models/college.model';

const selections = vi.hoisted(() => ({ pathname: '/colleges/example', courses: [] as unknown[] }));
vi.mock('next/navigation', () => ({
    usePathname: () => selections.pathname,
    useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
    notFound: () => { throw Error('not found'); },
}));
vi.mock('@/components/colleges/college-card-actions', () => ({
    CollegeCardActions: () => <button type="button">Compare</button>,
}));
vi.mock('@/services/college.service', () => ({
    getCollegeDetail: async () => ({ college: profile }),
    getCollegeDetailCourses: async () => selections.courses,
    getCollegeExamLinks: async () => [],
    getCollegeOverviewLists: async () => ({ reviews: [], similar: [], rankings: [] }),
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
        expect(screen.getByText('₹ 0')).toBeInTheDocument();
        expect(screen.getByText('NIRF Overall #12 · 2026')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Institution website/ })).toHaveAttribute('href', 'https://example.edu');
    });

    it('keeps all ten section links and marks only the active deep route', () => {
        selections.pathname = '/colleges/example/scholarships';
        render(<CollegeTabs base="/colleges/example" />);
        const nav = screen.getByRole('navigation', { name: 'College sections' });
        expect(within(nav).getAllByRole('link')).toHaveLength(10);
        expect(within(nav).getByRole('link', { name: 'Scholarships' })).toHaveAttribute('aria-current', 'page');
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
        expect(screen.getAllByText('Check admissions')).toHaveLength(2);
        expect(screen.getAllByText('Reported closed')).toHaveLength(2);
        expect(screen.getAllByText('₹ 0')).toHaveLength(2);
        expect(screen.getByRole('link', { name: /Official admissions/ })).toHaveAttribute('href', 'https://example.edu/apply');
        expect(container.innerHTML).not.toContain('javascript:');
    });
});
