// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import ExamSectionPage from '@/app/(public)/exams/[slug]/[section]/page';
import { ExamPreparationSources } from '@/components/exams/exam-preparation-sources';
import { ExamResearchLinks } from '@/components/exams/exam-research-links';
import { examPreparationSources } from '@/lib/exam-preparation-sources';

vi.mock('next/navigation', () => ({
    notFound: () => { throw new Error('missing'); },
    useRouter: () => ({ prefetch: vi.fn(), push: vi.fn() }),
    usePathname: () => '/exams/jee-main/papers',
}));
vi.mock('@/services/exam.service', () => ({
    getExamDetail: async () => ({
        exam: { slug: 'jee-main', name: 'JEE Main', shortName: 'JEE Main', examYear: 2027, officialWebsite: 'https://jeemain.nta.nic.in/' },
        dates: [], papers: [], mocks: [],
    }),
}));
describe('exam official preparation journey', () => {
    it('keeps historical papers and current-cycle resource types separate by exact exam identity and admits no current catalogue uploads', async () => {
        render(await ExamSectionPage({ params: Promise.resolve({ slug: 'jee-main', section: 'papers' }) }));
        expect(screen.getByRole('heading', { name: 'Official preparation sources' })).toBeInTheDocument();
        expect(screen.getByText(/No 2027-cycle resource for this section/)).toBeInTheDocument();
        expect(screen.getByRole('heading', { name: 'Earlier-cycle references' })).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Open official source — JEE Main 2026 question paper links/ })).toHaveAttribute('href', 'https://jeemain.nta.nic.in/2026-archive/');
        expect(screen.getByRole('link',{name:/Browse related reviewed exam resources/})).toHaveAttribute('href','/official-exam-resources#source-filters?exam=jee-main&kind=papers');
        expect(screen.getByText('No papers uploaded to this catalogue')).toBeInTheDocument();
        expect(screen.queryByText('JEE Main 2027 syllabus')).not.toBeInTheDocument();
    });
    it('preserves pending source as a publication check, not a verified available syllabus', () => {
        render(<ExamPreparationSources slug="jee-advanced" examYear={2027} section="syllabus" officialPortal="https://jeeadv.ac.in/" />);
        expect(screen.getByText('Publication pending at review')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Check issuer for publication/ })).toHaveAttribute('href', 'https://jeeadv.ac.in/syllabus.html');
        expect(screen.queryByText('Official source lists material')).not.toBeInTheDocument();
        expect(screen.getByRole('link',{name:/Browse related reviewed exam resources/})).toHaveAttribute('href','/official-exam-resources#source-filters?exam=jee-advanced&kind=syllabus');
    });
    it('distinguishes UG and PG materials, historical cycles and later cycles', () => {
        expect(examPreparationSources('cuet-ug', 2027, 'syllabus').earlier.map(row => row.id)).toEqual(['cuet-ug-2026-syllabus']);
        expect(examPreparationSources('cuet-pg', 2027, 'syllabus').cycle.map(row => row.id)).toEqual(['cuet-pg-2027-syllabus']);
        expect(examPreparationSources('cuet-pg', 2026, 'syllabus').cycle).toEqual([]);
        expect(examPreparationSources('cuet-pg', 2026, 'syllabus').earlier).toEqual([]);
        expect(examPreparationSources('cuet-pg', undefined, 'syllabus').other).toHaveLength(1);
        expect(examPreparationSources('unknown', 2027, 'papers').cycle).toEqual([]);
    });
    it('preserves separate track and cycle context, and rejects unsafe fallback portal', () => {
        const { container } = render(<ExamPreparationSources slug="ailet" examYear={2027} section="papers" officialPortal="javascript:alert(1)" />);
        expect(screen.getByText('Already-held December 2026 exam, admission cycle 2027; UG series A–D')).toBeInTheDocument();
        expect(screen.getByText('Already-held December 2026 exam, admission cycle 2027; PG series A–D')).toBeInTheDocument();
        expect(screen.getByText('Official exam portal not recorded.')).toBeInTheDocument();
        expect(container.innerHTML).not.toContain('javascript:');
    });
    it('provides registration step links and correct historical GATE score context without predicting outcomes', () => {
        render(<ExamResearchLinks slug="gate" shortName="GATE" portal="https://gate2027.iitm.ac.in/" section="application" />);
        expect(screen.getByRole('link', { name: /Exam eligibility guide/ })).toHaveAttribute('href', '/exams/gate/eligibility');
        expect(screen.getByRole('link', { name: /Check dated references/ })).toHaveAttribute('href', '/exams/gate/dates');
        expect(screen.getByRole('link', { name: /Check admit card guidance/ })).toHaveAttribute('href', '/exams/gate/admit-card');
        expect(screen.getByRole('link', { name: /CCMT historical GATE scores/ })).toHaveAttribute('href', '/ccmt-gate-historical-scores');
        expect(screen.getByText(/not ranks, raw marks or percentiles/)).toBeInTheDocument();
    });
});
