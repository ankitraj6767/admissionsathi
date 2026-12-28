/** @vitest-environment jsdom */
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import p1 from '../../../data/verified/programmes-1.json';
import { validateProgrammeReferences } from '@/lib/programme-reference-fallback';
import CollegeCoursesPage from '@/app/(public)/colleges/[slug]/courses/page';
const mocks = vi.hoisted(() => ({ courses: [] as unknown[], profile: {} as Record<string,unknown>, exists: vi.fn() }));
vi.mock('next/navigation', () => ({ notFound: () => { throw new Error('not found'); }, useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }) }));
vi.mock('@/services/college.service', () => ({
    getCollegeDetail: async () => ({ college: mocks.profile }), getCollegeDetailCourses: async () => mocks.courses,
    checkCollegeProgrammeRelations: mocks.exists,
}));
const source = validateProgrammeReferences([p1])[0]!;
beforeEach(() => {
    mocks.courses = []; mocks.exists.mockReset(); mocks.exists.mockResolvedValue(false);
    mocks.profile = {
        _id: 'verified-college-id', slug: 'exact-college', name: source.institutionName,
        cityName: source.city, stateName: source.state, status: 'published', isDeleted: false,
        courses: [], contact: { website: source.officialWebsite },
        dataSourceNote: 'Source (' + source.sourceId + '): ' + source.rankingSource + '. Reviewed.',
    };
});
describe('source-only college courses page integration', () => {
    it('renders source references only after explicit all-status zero relation check', async () => {
        render(await CollegeCoursesPage({ params: Promise.resolve({ slug: 'exact-college' }) }));
        expect(mocks.exists).toHaveBeenCalledWith('verified-college-id');
        expect(screen.getByRole('heading', { name: 'Official programme references' })).toBeTruthy();
        expect(screen.getByText('No published programmes yet')).toBeTruthy();
        expect(screen.getByRole('heading', { name: source.programmes[0]!.programmeName })).toBeTruthy();
        expect(screen.getByRole('heading', { name: 'Official curriculum & syllabus references' })).toBeTruthy();
        expect(screen.getByRole('link', { name: /Open official curriculum table for B.Tech. in Computer Science and Engineering/ }).getAttribute('href')).toBe('https://www.cse.iitm.ac.in/btech.php');
    });
    it('hides an otherwise legitimate fallback when stored inactive/archived relation is present', async () => {
        mocks.exists.mockResolvedValue(true);
        render(await CollegeCoursesPage({ params: Promise.resolve({ slug: 'exact-college' }) }));
        expect(mocks.exists).toHaveBeenCalled();
        expect(screen.queryByRole('heading', { name: 'Official programme references' })).toBeNull();
        expect(screen.queryByRole('heading', { name: 'Official curriculum & syllabus references' })).toBeNull();
    });
    it('keeps the separately labelled historical PG catalogue navigable even when stored relations exist', async () => {
        mocks.profile = {
            _id: '0123456789abcdef01234567', slug: 'university-of-jammu-jammu', name: 'University of Jammu',
            cityName: 'Jammu', stateName: 'Jammu and Kashmir', status: 'published', isDeleted: false,
            ownership: 'Government', courses: [], contact: { website: 'https://jammuuniversity.ac.in/' },
            dataSourceNote: 'Source (IR-O-U-0195): https://www.nirfindia.org/Rankings/2025/UniversityRanking.html. Reviewed.',
        };
        mocks.exists.mockResolvedValue(true);
        render(await CollegeCoursesPage({ params: Promise.resolve({ slug: 'university-of-jammu-jammu' }) }));
        expect(screen.getByRole('link', { name: /Explore historical PG programme sources/ })).toHaveAttribute('href','/official-jammu-pg-programmes');
        expect(screen.getByText('No published programmes yet')).toBeTruthy();
        expect(screen.queryByRole('heading', { name: 'Official programme references' })).toBeNull();
    });
    it('does not equate read uncertainty with confirmed absence', async () => {
        mocks.exists.mockResolvedValue(null);
        render(await CollegeCoursesPage({ params: Promise.resolve({ slug: 'exact-college' }) }));
        expect(screen.queryByRole('heading', { name: 'Official programme references' })).toBeNull();
        expect(screen.queryByRole('heading', { name: 'Official curriculum & syllabus references' })).toBeNull();
    });
});
