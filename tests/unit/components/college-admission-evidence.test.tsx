// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CollegeAdmissionsPage from '@/app/(public)/colleges/[slug]/admissions/page';
import { collegeAdmissionNotices } from '@/lib/college-admission-notices';
import { validateProgrammeReferences, matchReviewedProgrammeInstitution } from '@/lib/programme-reference-fallback';
import { validateRankNeutralProgrammeReferences } from '@/lib/rank-neutral-programme-references';
import programme1 from '../../../data/verified/programmes-1.json';
import programme2 from '../../../data/verified/programmes-2.json';
import programme3 from '../../../data/verified/programmes-3.json';
import regionalProgramme from '../../../data/verified/rank-neutral-programme-references-1.json';
import { rankNeutralAdmissionNotices } from '@/lib/rank-neutral-admission-notices';

const state = vi.hoisted(() => ({ college: {} as object, courses: [] as unknown[], reject: false }));
vi.mock('next/navigation', () => ({
    notFound: () => { throw Error('not found'); },
    useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
}));
vi.mock('@/services/college.service', () => ({
    getCollegeDetail: async () => ({ college: state.college }),
    getCollegeDetailCourses: async () => { if (state.reject) throw Error('unavailable'); return state.courses; },
    getCollegeExamLinks: async () => [],
}));

function identity() {
    const row = validateProgrammeReferences([programme1, programme2, programme3]).find(item => item.sourceId === 'IR-L-U-0111')!;
    return {
        _id: 'college', slug: 'example', name: row.institutionName, cityName: row.city, stateName: row.state, ownership: 'Government',
        status: 'published' as const, isDeleted: false, contact: { website: row.officialWebsite },
        dataSourceNote: `Source (${row.sourceId}): ${row.rankingSource}. Identity reviewed.`,
    } as unknown as Parameters<typeof matchReviewedProgrammeInstitution>[0] & { slug: string };
}

beforeEach(() => {
    state.college = { _id: 'college', slug: 'example', name: 'Example institute', contact: { website: 'https://example.edu/' } };
    state.courses = [];
    state.reject = false;
});
const page = () => CollegeAdmissionsPage({ params: Promise.resolve({ slug: 'example' }) });
describe('college admissions application guide', () => {
    it('keeps recorded values separate from reviewed notices, without open or closed live status', async () => {
        state.courses = [
            { _id: '1', courseName: 'B.Tech.', admissionOpen: true, applicationDeadline: '2026-01-01T18:30:00.000Z', provenance: { admissionsUrl: 'https://example.edu/apply', retrievedOn: '2025-12-01' } },
            { _id: '2', courseName: 'MBA', admissionOpen: false, provenance: { admissionsUrl: 'javascript:alert(1)' } },
            { _id: '3', courseName: 'M.Sc.' },
        ];
        const { container } = render(await page());
        expect(screen.getByText('Reported open — recheck')).toBeInTheDocument();
        expect(screen.getByText('Reported closed — recheck')).toBeInTheDocument();
        expect(screen.getByText('02 Jan 2026')).toBeInTheDocument();
        expect(screen.getByText(/flag and deadline not independently confirmed here/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Recorded programme admissions source/ })).toHaveAttribute('href', 'https://example.edu/apply');
        expect(screen.getAllByRole('link', { name: /Institution website \(programme link unavailable\)/ })).toHaveLength(2);
        expect(container.querySelector('table')).toBeNull();
        expect(container.innerHTML).not.toContain('javascript:');
    });
    it('shows scoped official notices, original time precision, and actual student routes for an exact identity', async () => {
        state.college = { ...identity(), admissionsHtml: '<p>Editor-managed enrolment procedure.</p>' };
        render(await page());
        expect(screen.getByRole('heading', { name: 'Reviewed official admission notices' })).toBeInTheDocument();
        expect(screen.getByText('Editor-managed enrolment procedure.')).toBeInTheDocument();
        expect(screen.getAllByText(/11:00 \(time as stated; zone not specified\)/).length).toBeGreaterThan(0);
        expect(screen.getAllByRole('link', { name: /Open official notice/ })[0]).toHaveAttribute('href', expect.stringContaining('nationallawuniversitydelhi.in'));
        const shortcuts = screen.getByRole('navigation', { name: 'Application research shortcuts' });
        expect(within(shortcuts).getByRole('link', { name: /historical cut-offs/ })).toHaveAttribute('href', '/colleges/example/cutoff');
        expect(within(shortcuts).getByRole('link', { name: /Organise my deadlines/ })).toHaveAttribute('href', '/admission-planner');
    });
    it('does not associate a differently located, hidden, or unverified identity with an issuer notice', () => {
        expect(collegeAdmissionNotices(identity()).length).toBeGreaterThan(0);
        expect(collegeAdmissionNotices({ ...identity(), cityName: 'Different city' })).toEqual([]);
        expect(collegeAdmissionNotices({ ...identity(), ownership: 'Private' })).toEqual([]);
        expect(collegeAdmissionNotices({ ...identity(), dataSourceNote: '' })).toEqual([]);
        expect(collegeAdmissionNotices({ ...identity(), isDeleted: true })).toEqual([]);
    });
    it('preserves exact regional notice scope with its independently reviewed identity', () => {
        const row = validateRankNeutralProgrammeReferences(regionalProgramme).find(item => rankNeutralAdmissionNotices.some(notice => notice.sourceId === item.sourceId))!;
        const exact = {
            _id: 'r', name: row.institutionName, cityName: row.city, stateName: row.state, ownership: 'Government', status: 'published', isDeleted: false,
            contact: { website: row.officialWebsite },
            dataSourceNote: `Official institution identity (${row.sourceId}): ${row.governmentSource}. Campus: ${row.locationSource}. Rank and other metrics not verified.`,
        } as unknown as Parameters<typeof matchReviewedProgrammeInstitution>[0];
        const notice = rankNeutralAdmissionNotices.find(item => item.sourceId === row.sourceId)!;
        expect(collegeAdmissionNotices(exact)).toEqual(expect.arrayContaining([expect.objectContaining({ title: notice.programme, scope: notice.campusScope, cycle: notice.cycle })]));
        expect(collegeAdmissionNotices({ ...exact, contact: { website: 'https://other.edu/' } })).toEqual([]);
    });
    it('keeps empty or unavailable catalogue records useful without implying no applications or exams exist', async () => {
        state.reject = true;
        render(await page());
        expect(screen.getByText(/Programme application records could not be loaded/)).toBeInTheDocument();
        expect(screen.getByText(/does not mean an entrance exam is unnecessary/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'reviewed admission notice directory' })).toHaveAttribute('href', '/institution-admission-notices');
        expect(screen.getByRole('link', { name: /Request free counselling/ })).toHaveAttribute('href', '/book-counselling?college=example');
    });
});
