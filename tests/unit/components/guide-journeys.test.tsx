// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { GuideContent, recordedGuideAmount } from '@/components/shared/guide-content';
import { CourseTabs } from '@/components/courses/course-tabs';
import { ExamTabs } from '@/components/exams/exam-tabs';
import CourseDetailPage from '@/app/(public)/courses/[slug]/page';
import ExamDetailPage from '@/app/(public)/exams/[slug]/page';
import ExamSectionPage from '@/app/(public)/exams/[slug]/[section]/page';

const controls = vi.hoisted(() => ({
    pathname: '/courses/fixture',
    course: {} as Record<string, unknown>,
    exam: {} as Record<string, unknown>,
    dates: [] as unknown[],
    collegeRows: [] as unknown[],
}));
vi.mock('next/navigation', () => ({
    usePathname: () => controls.pathname,
    useRouter: () => ({ push: vi.fn(), prefetch: vi.fn() }),
    notFound: () => { throw Error('not found'); },
    redirect: () => { throw Error('redirect'); },
}));
vi.mock('@/components/analytics/view-count-tracker', () => ({ ViewCountTracker: () => null }));
vi.mock('@/services/course.service', () => ({
    getCourseDetail: async () => ({ course: controls.course, specializations: [], colleges: controls.collegeRows, related: [], articles: [] }),
}));
vi.mock('@/services/exam.service', () => ({
    getExamDetail: async () => ({ exam: controls.exam, dates: controls.dates, colleges: { items: [] }, papers: [], mocks: [], articles: [], predictors: [] }),
}));

beforeEach(() => {
    controls.pathname = '/courses/fixture';
    controls.course = {
        _id: 'course', slug: 'fixture', name: 'Fixture programme', categoryName: 'Engineering',
        level: 'UG', durationLabel: '', overview: '<p><br></p>', collegeCount: 0, studyModes: [],
        averageFee: { currency: 'USD', min: 0, max: 2500, note: 'Recorded catalogue figure' },
    };
    controls.exam = {
        _id: 'exam', slug: 'fixture-exam', name: 'Fixture entrance examination', shortName: 'Fixture',
        examYear: 2027, level: 'National', category: 'Engineering', conductingBody: 'Example exam body',
        mode: [], officialWebsite: 'javascript:alert(1)', acceptedByCollegeCount: 0,
    };
    controls.dates = [];
    controls.collegeRows = [];
});

describe('source-first guide journeys', () => {
    it('preserves actual zero, currency, decimal amounts and missing values without inventing fees', () => {
        expect(recordedGuideAmount(undefined, 'INR')).toBe('Not recorded');
        expect(recordedGuideAmount(-1, 'INR')).toBe('Not recorded');
        expect(recordedGuideAmount(0, 'INR')).toBe('₹0');
        expect(recordedGuideAmount(2500.5, 'USD')).toContain('2,500.5');
        expect(recordedGuideAmount(2500, undefined)).toBe('2,500 (currency not recorded)');
    });

    it('keeps admin-authored text and image-only content; blank rich text has an explicit replacement', () => {
        const { container, rerender } = render(<GuideContent html="<p><br></p>" missing="Not recorded yet" />);
        expect(screen.getByText('Not recorded yet')).toBeInTheDocument();
        rerender(<GuideContent html="<p>Official notice text</p>" missing="Not recorded yet" />);
        expect(screen.getByText('Official notice text')).toBeInTheDocument();
        expect(screen.queryByText('Not recorded yet')).not.toBeInTheDocument();
        rerender(<GuideContent html={'<img src="/brand/logo.svg" alt="CMS image" />'} missing="Not recorded yet" />);
        expect(container.querySelector('img')).toHaveAttribute('alt', 'CMS image');
        expect(screen.queryByText('Not recorded yet')).not.toBeInTheDocument();
    });

    it('marks active course and exam deep links while preserving every section destination', () => {
        controls.pathname = '/courses/fixture/fees';
        const { rerender } = render(<CourseTabs slug="fixture" />);
        let nav = screen.getByRole('navigation', { name: 'Course sections' });
        expect(within(nav).getAllByRole('link')).toHaveLength(7);
        expect(within(nav).getByRole('link', { name: 'Fees' })).toHaveAttribute('aria-current', 'page');
        expect(within(nav).getByRole('link', { name: 'Colleges' })).toHaveAttribute('href', '/colleges/course/fixture');
        controls.pathname = '/exams/fixture-exam/admit-card';
        rerender(<ExamTabs base="/exams/fixture-exam" />);
        nav = screen.getByRole('navigation', { name: 'Exam sections' });
        expect(within(nav).getAllByRole('link')).toHaveLength(11);
        expect(within(nav).getByRole('link', { name: 'Admit Card' })).toHaveAttribute('aria-current', 'page');
    });

    it('course overview offers next steps and distinguishes a missing eligibility/duration from recorded fee', async () => {
        render(await CourseDetailPage({ params: Promise.resolve({ slug: 'fixture' }) }));
        expect(screen.getByRole('heading', { level: 1, name: 'Fixture programme' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open admission planner' })).toHaveAttribute('href', '/admission-planner');
        expect(screen.getByText(/Eligibility requirements are not recorded/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Review linked institution admission sources/ })).toHaveAttribute('href', '/courses/fixture/admission#course-institution-admission-sources');
        expect(screen.getByText(/No exact programme examples are linked to this particular course record/)).toBeInTheDocument();
        expect(screen.getByText('Recorded catalogue figure')).toBeInTheDocument();
        expect(screen.getByText(/US\$2,500|\$2,500/)).toBeInTheDocument();
        expect(screen.getAllByText('Not recorded').length).toBeGreaterThan(1);
    });

    it('places compact course decisions before the overview and keeps their three exact destinations', async () => {
        render(await CourseDetailPage({ params: Promise.resolve({ slug: 'fixture' }) }));
        const journey = screen.getByRole('region', { name: 'Find the right programme for you' });
        const decisions = within(journey);
        expect(decisions.getAllByRole('listitem')).toHaveLength(3);
        expect(decisions.getByRole('link', { name: 'Check eligibility' })).toHaveAttribute('href', '/courses/fixture/admission');
        expect(decisions.getByRole('link', { name: 'Review fee details' })).toHaveAttribute('href', '/courses/fixture/fees');
        expect(decisions.getByRole('link', { name: 'Explore college options' })).toHaveAttribute('href', '/colleges/course/fixture');
        expect(journey.compareDocumentPosition(screen.getByRole('heading', { name: 'Course overview' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
        expect(decisions.getByText(/missing amount does not mean a zero fee/)).toBeInTheDocument();
    });

    it('course overview shows strictly matched historical DU source evidence separately from missing live programme links', async () => {
        controls.pathname = '/courses/b-sc-hons-physics';
        controls.course = {
            ...controls.course, slug: 'b-sc-hons-physics', name: 'B.Sc. (Hons.) Physics',
            categoryName: 'Science', level: 'Undergraduate', durationMonths: 48,
            status: 'published', isDeleted: false,
        };
        const { rerender } = render(await CourseDetailPage({ params: Promise.resolve({ slug: 'b-sc-hons-physics' }) }));
        expect(screen.getByRole('heading', { name: 'Exact DU historical allocation evidence' })).toBeInTheDocument();
        expect(screen.getByText(/No exact programme examples are linked to this particular course record/)).toBeInTheDocument();
        expect(screen.getByText(/source-only cross-reference/)).toBeInTheDocument();
        controls.course = { ...controls.course, durationMonths: 36 };
        rerender(await CourseDetailPage({ params: Promise.resolve({ slug: 'b-sc-hons-physics' }) }));
        expect(screen.queryByRole('heading', { name: 'Exact DU historical allocation evidence' })).not.toBeInTheDocument();
    });

    it('course overview exposes exact reviewed JoSAA scope links without conflating DU or live programme relationships', async () => {
        controls.pathname = '/courses/b-tech-cse';
        controls.course = {
            ...controls.course, slug: 'b-tech-cse', name: 'B.Tech Computer Science & Engineering',
            categoryName: 'Engineering', level: 'Undergraduate', durationMonths: 48,
            status: 'published', isDeleted: false,
        };
        const { rerender } = render(await CourseDetailPage({ params: Promise.resolve({ slug: 'b-tech-cse' }) }));
        expect(screen.getByRole('heading', { name: 'Exact JoSAA historical engineering ranks' })).toBeInTheDocument();
        expect(screen.getByText(/No exact programme examples are linked to this particular course record/)).toBeInTheDocument();
        expect(screen.queryByRole('heading', { name: 'Exact DU historical allocation evidence' })).not.toBeInTheDocument();
        const link = screen.getByRole('link', { name: /Explore exact NIT rank rows/ });
        const url = new URL(link.getAttribute('href')!, 'https://fixture.invalid');
        expect(url.searchParams.get('scope')).toBe('NIT');
        expect(url.searchParams.get('programme')).toBe('Computer Science and Engineering (4 Years, Bachelor of Technology)');
        expect(url.searchParams.has('quota')).toBe(false);
        controls.course = { ...controls.course, level: 'Integrated' };
        rerender(await CourseDetailPage({ params: Promise.resolve({ slug: 'b-tech-cse' }) }));
        expect(screen.queryByRole('heading', { name: 'Exact JoSAA historical engineering ranks' })).not.toBeInTheDocument();
    });

    it('an exact college fee link is reachable and an unknown annual fee is not formatted as an amount', async () => {
        controls.collegeRows = [{ _id: 'college', collegeSlug: 'example-college', collegeName: 'Example college', totalSeats: 0 }];
        render(await CourseDetailPage({ params: Promise.resolve({ slug: 'fixture' }) }));
        expect(screen.getByRole('link', { name: /College fee sources/ })).toHaveAttribute('href', '/colleges/example-college/fees');
        expect(screen.getByText(/0 seats recorded/)).toBeInTheDocument();
    });

    it('uses exact institution relation title, source and fee anchor without treating unknown fees as zero', async () => {
        controls.collegeRows = [{
            _id: 'programme-actual', collegeSlug: 'example-college', collegeName: 'Example college', courseName: 'Specific advanced programme',
            feeScheduleCount: 1, admissionOpen: true, provenance: { programmeSourceUrl: 'https://college.example.edu/programme', admissionsUrl: 'javascript:alert(1)', retrievedOn: '2026-12-25' },
        }];
        const { container } = render(await CourseDetailPage({ params: Promise.resolve({ slug: 'fixture' }) }));
        expect(screen.getByRole('heading', { name: 'Specific advanced programme' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /1 source-linked fee schedule/ })).toHaveAttribute('href', '/colleges/example-college/fees#programme-fees-programme-actual');
        expect(screen.getByRole('link', { name: /View programme record/ })).toHaveAttribute('href', '/colleges/example-college/courses#programme-programme-actual');
        expect(screen.getByRole('link', { name: /Recorded programme source/ })).toHaveAttribute('href', 'https://college.example.edu/programme');
        expect(screen.getByText('Admissions source not recorded')).toBeInTheDocument();
        expect(screen.getByText('Reported open')).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
        expect(screen.getByRole('link', { name: 'Review in planner' })).toHaveAttribute('href', '/admission-planner?college=example-college#catalogue-import');
    });

    it('exam overview gives explicit no-date/eligibility states and never exposes an unsafe portal', async () => {
        controls.pathname = '/exams/fixture-exam';
        const { container } = render(await ExamDetailPage({ params: Promise.resolve({ slug: 'fixture-exam' }) }));
        expect(screen.getByText(/No examination dates are recorded/)).toBeInTheDocument();
        expect(screen.getByText('Official portal not recorded.')).toBeInTheDocument();
        expect(screen.getByText(/Eligibility is not recorded here/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Check exam dates' })).toHaveAttribute('href', '/exams/fixture-exam/dates');
        expect(screen.getByRole('link', { name: /Explore official admission calendar/ })).toHaveAttribute('href', '/admission-calendar');
        expect(container.innerHTML).not.toContain('javascript:');
    });

    it('puts the exact exam application and eligibility destinations in the issuer-first action panel', async () => {
        controls.pathname = '/exams/fixture-exam';
        controls.exam = { ...controls.exam, officialWebsite: 'https://example.edu/exam' };
        render(await ExamDetailPage({ params: Promise.resolve({ slug: 'fixture-exam' }) }));
        const panel = screen.getByRole('region', { name: 'Exam dates & application notices' });
        const actions = within(panel);
        expect(actions.getByRole('link', { name: /Open official portal/ })).toHaveAttribute('href', 'https://example.edu/exam');
        expect(actions.getByRole('link', { name: 'Application guide →' })).toHaveAttribute('href', '/exams/fixture-exam/application');
        expect(actions.getByRole('link', { name: 'Check eligibility →' })).toHaveAttribute('href', '/exams/fixture-exam/eligibility');
        expect(panel.compareDocumentPosition(screen.getByRole('heading', { name: 'Overview' })) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('exam overview preserves real issuer-linked date rows ahead of overview and links official portal', async () => {
        controls.pathname = '/exams/jee-main';
        // Use the actual matching issuer identity and a historical cycle
        // without a special 2027 schedule override.
        controls.exam = { ...controls.exam, slug: 'jee-main', name: 'Joint Entrance Examination Main', shortName: 'JEE Main', examYear: 2026, officialWebsite: 'https://jeemain.nta.nic.in/' };
        controls.dates = [{ _id: 'official', examShortName: 'JEE Main', event: 'Fixture registration', examYear: 2026, startDate: '2026-01-01', description: 'Issuer: https://www.nta.gov.in/official.pdf; reviewed 2026-12-25.', isTentative: true, isKeyDate: true }];
        render(await ExamDetailPage({ params: Promise.resolve({ slug: 'jee-main' }) }));
        expect(screen.getByText(/Issuer-linked catalogue dates are shown below/)).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Issuer notice/ })).toHaveAttribute('href', 'https://www.nta.gov.in/official.pdf');
        expect(screen.getByText('Tentative')).toBeInTheDocument();
        const calendar = screen.getByRole('heading', { name: 'Exam calendar' });
        const overview = screen.getByRole('heading', { name: 'Overview' });
        expect(calendar.compareDocumentPosition(overview) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });

    it('withholds an issuer-linked date belonging to a different exam identity', async () => {
        controls.pathname = '/exams/jee-main';
        controls.exam = { ...controls.exam, slug: 'jee-main', name: 'Joint Entrance Examination Main', shortName: 'JEE Main', examYear: 2026, officialWebsite: 'https://jeemain.nta.nic.in/' };
        controls.dates = [{ _id: 'other-exam', examShortName: 'JEE Advanced', event: 'Other test registration', examYear: 2026, startDate: '2026-01-01', description: 'Issuer: https://jeeadv.ac.in/official.pdf; reviewed 2026-12-25.', isTentative: true, isKeyDate: true }];
        render(await ExamDetailPage({ params: Promise.resolve({ slug: 'jee-main' }) }));
        expect(screen.getByText(/No examination dates are recorded/)).toBeInTheDocument();
        expect(screen.queryByText('Other test registration')).not.toBeInTheDocument();
        expect(screen.queryByRole('link', { name: /Issuer notice/ })).not.toBeInTheDocument();
    });

    it('does not contradict an issuer-linked CAT date with an obsolete pending snapshot', async () => {
        controls.exam = { ...controls.exam, slug: 'cat', name: 'Common Admission Test', shortName: 'CAT', examYear: 2027 };
        controls.dates = [{ _id: 'issuer', examShortName: 'CAT', event: 'Registration notice', examYear: 2027, startDate: '2027-07-01', description: 'Issuer: https://iimcat.ac.in/notice.pdf; reviewed 2026-12-26.', isTentative: true }];
        render(await ExamDetailPage({ params: Promise.resolve({ slug: 'cat' }) }));
        expect(screen.getByRole('heading', { name: 'Exam calendar' })).toBeInTheDocument();
        expect(screen.getByText('Registration notice')).toBeInTheDocument();
        expect(screen.queryByText('No official CAT 2027 schedule has been verified.')).not.toBeInTheDocument();
    });

    it('shows a relevant admin-recorded application date for a general exam without implying issuer verification', async () => {
        controls.dates = [{ _id: 'record', examShortName: 'Fixture', event: 'Application window', examYear: 2027, startDate: '2027-01-01', endDate: '2027-02-01', description: 'Editorial date' }];
        render(await ExamSectionPage({ params: Promise.resolve({ slug: 'fixture-exam', section: 'application' }) }));
        expect(screen.getByText('Application window')).toBeInTheDocument();
        expect(screen.getByText(/Catalogue date · issuer source not recorded/)).toBeInTheDocument();
        expect(screen.getByText('Verify date')).toBeInTheDocument();
    });

    it('missing exam section displays an actionable no-data state, not an empty decorative panel', async () => {
        controls.pathname = '/exams/fixture-exam/eligibility';
        render(await ExamSectionPage({ params: Promise.resolve({ slug: 'fixture-exam', section: 'eligibility' }) }));
        expect(screen.getByText(/This information is not recorded for the cycle/)).toBeInTheDocument();
    });
});
