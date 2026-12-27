// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import CourseAdmissionPage from '@/app/(public)/courses/[slug]/admission/page';
import CourseSyllabusPage from '@/app/(public)/courses/[slug]/syllabus/page';
import { CourseProgrammeSourceExamples } from '@/components/courses/course-programme-source-examples';
import type { CourseCollegeFeeOption } from '@/db/repositories/college.repository';

const state = vi.hoisted(() => ({ rows: [] as unknown[] }));
vi.mock('next/navigation', () => ({
    usePathname: () => '/courses/example/syllabus',
    useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
    notFound: () => { throw new Error('not found'); },
    redirect: () => { throw new Error('redirect'); },
}));
vi.mock('@/services/course.service', () => ({
    getCourseSection: async () => ({
        course: { slug: 'example', name: 'Example course', eligibility: '<p>Catalogue eligibility text</p>', syllabusHtml: '<p>Editor-managed syllabus</p>' },
        colleges: state.rows,
    }),
}));
const example = {
    _id: 'programme-row', courseName: 'Exact institution programme', collegeName: 'Example institution', collegeSlug: 'example-college',
    provenance: { admissionsUrl: 'https://example.edu/apply', programmeSourceUrl: 'https://example.edu/programme' }, admissionOpen: false,
};
beforeEach(() => { state.rows = [example]; });
describe('course source-first subpages', () => {
    it('retains editor-managed admission copy while linking exact institution programme and recorded status', async () => {
        const element = await CourseAdmissionPage({ params: Promise.resolve({ slug: 'example' }) });
        // CourseSubpage is an async server component, resolve it in the test.
        const { CourseSubpage } = await import('@/components/courses/course-subpage');
        render(await CourseSubpage(element.props));
        expect(screen.getByText('Catalogue eligibility text')).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Exact institution programme' })).toBeInTheDocument();
        expect(screen.getByText('Reported closed — recheck')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Recorded admissions source/ })).toHaveAttribute('href', example.provenance.admissionsUrl);
        expect(screen.getByRole('link', { name: /College admission guide/ })).toHaveAttribute('href', '/colleges/example-college/admissions');
        expect(screen.getByRole('link', { name: /College programme records/ })).toHaveAttribute('href', '/colleges/example-college/courses#programme-records');
        const admissionSources = document.querySelector('#course-institution-admission-sources');
        const eligibility = document.querySelector('#course-eligibility');
        expect(admissionSources).toBeInTheDocument();
        expect(eligibility).toBeInTheDocument();
        expect(admissionSources!.compareDocumentPosition(eligibility!) & Node.DOCUMENT_POSITION_FOLLOWING).not.toBe(0);
        expect(screen.getByRole('link', { name: /Jump to general eligibility/ })).toHaveAttribute('href', '#course-eligibility');
        expect(screen.getByText('Recorded admissions source links: 1 of 1 linked examples shown')).toBeInTheDocument();
    });
    it('preserves editor syllabus and clearly scopes tentative/historical source reference separately from general programme URL', async () => {
        state.rows = [{ ...example, curriculumReference: { sourceUrl: 'https://example.edu/syllabus.pdf', sourceKind: 'Proposed curriculum (PDF)', cycleLabel: '2025–26', reviewNote: 'Proposed; check the final approved version.', reviewedOn: '2026-12-26' } }];
        const element = await CourseSyllabusPage({ params: Promise.resolve({ slug: 'example' }) });
        const { CourseSubpage } = await import('@/components/courses/course-subpage');
        render(await CourseSubpage(element.props));
        expect(screen.getByText('Editor-managed syllabus')).toBeInTheDocument();
        expect(screen.getByText('Scope: 2025–26')).toBeInTheDocument();
        expect(screen.getByText('Proposed; check the final approved version.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Open official curriculum source/ })).toHaveAttribute('href', 'https://example.edu/syllabus.pdf');
        expect(screen.getByRole('link', { name: /College programme records/ })).toHaveAttribute('href', '/colleges/example-college/courses#programme-records');
    });
    it('counts only safe recorded admissions sources, prioritizes their examples, and labels review dates separately', () => {
        const rows = [
            { ...example, _id: 'missing', courseName: 'No admissions URL', provenance: { programmeSourceUrl: 'https://example.edu/programme', retrievedOn: '2025-12-25' } },
            { ...example, _id: 'wrong-issuer', courseName: 'Mismatched issuer', provenance: { sourceId: 'IR-E-U-0456', admissionsUrl: 'https://example.edu/apply', retrievedOn: '2025-12-25' } },
            { ...example, _id: 'valid', courseName: 'IIT exact example', provenance: { sourceId: 'IR-E-U-0456', admissionsUrl: 'https://iitm.ac.in/admissions', programmeSourceUrl: 'https://iitm.ac.in/programmes', retrievedOn: '2025-12-26' } },
            { ...example, _id: 'future', courseName: 'Review date unavailable', provenance: { admissionsUrl: 'https://example.edu/apply', retrievedOn: '2099-01-01' } },
        ] as unknown as CourseCollegeFeeOption[];
        const { container } = render(<CourseProgrammeSourceExamples rows={rows} kind="admission" courseSlug="example" />);
        expect(screen.getByText('Recorded admissions source links: 2 of 4 linked examples shown')).toBeInTheDocument();
        expect(screen.getByText(/not a list of currently open applications/)).toBeInTheDocument();
        const items = screen.getAllByRole('listitem');
        expect(within(items[0]).getByRole('heading', { name: 'IIT exact example' })).toBeInTheDocument();
        expect(within(items[1]).getByRole('heading', { name: 'Review date unavailable' })).toBeInTheDocument();
        expect(within(items[0]).getByRole('link', { name: 'Recorded admissions source (opens in a new tab)' })).toHaveAttribute('href', 'https://iitm.ac.in/admissions');
        expect(container.querySelectorAll('time')).toHaveLength(1);
        expect(container.querySelector('time')).toHaveAttribute('datetime', '2025-12-26');
        expect(screen.getByText(/This is not an application deadline/)).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'Recorded admissions source (opens in a new tab)' })).toHaveLength(2);
        expect(container.innerHTML).not.toContain('#programme-valid');
    });

    it('does not assign a generic programme link as a syllabus or render unsafe sources', () => {
        const { container } = render(<CourseProgrammeSourceExamples rows={[{ ...example, provenance: { programmeSourceUrl: 'javascript:alert(1)' } }] as unknown as CourseCollegeFeeOption[]} kind="syllabus" courseSlug="example" />);
        expect(screen.getByText(/No exact reviewed curriculum reference attached/)).toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Open official curriculum source/ })).not.toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
    });
    it('gives a useful honest no-example state and directory entry point', () => {
        render(<CourseProgrammeSourceExamples rows={[]} kind="admission" courseSlug="example" />);
        expect(screen.getByText(/No linked programme examples are available in this view/)).toBeInTheDocument();
        expect(screen.getByText('No linked examples in this view')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Browse linked colleges/ })).toHaveAttribute('href', '/colleges/course/example');
    });
});
