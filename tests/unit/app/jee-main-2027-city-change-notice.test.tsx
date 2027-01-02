import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ExamDetailPage from '@/app/(public)/exams/[slug]/page';
import ExamSectionPage from '@/app/(public)/exams/[slug]/[section]/page';
import { getExamDetail } from '@/services/exam.service';

vi.mock('@/services/exam.service', () => ({ getExamDetail: vi.fn() }));
vi.mock('@/components/exams/exam-tabs', () => ({ ExamTabs: () => null }));
vi.mock('@/components/analytics/view-count-tracker', () => ({ ViewCountTracker: () => null }));

const jee = { _id: '507f1f77bcf86cd799439011', slug: 'jee-main', name: 'Joint Entrance Examination (Main)', shortName: 'JEE Main', conductingBody: 'NTA', officialWebsite: 'https://jeemain.nta.nic.in/', examYear: 2027, status: 'published' };
const sourceDate = { _id: 'event', examYear: 2027, examShortName: 'JEE Main', event: 'Session 2 application window', description: 'Issuer: https://www.nta.gov.in/uploads/bulletin.pdf; reviewed 2026-12-26.', startDate: new Date('2027-01-05'), isKeyDate: true };
const title = 'JEE Main 2027 Session 1: limited exam-city change';
function mock(exam = jee, dates: unknown[] = []) {
    vi.mocked(getExamDetail).mockResolvedValue({ exam, dates, colleges: { items: [] }, papers: [], mocks: [], articles: [], predictors: [] } as unknown as Awaited<ReturnType<typeof getExamDetail>>);
}
const overview = (slug: string) => ExamDetailPage({ params: Promise.resolve({ slug }) });
const section = (slug: string, section: string) => ExamSectionPage({ params: Promise.resolve({ slug, section }) });

describe('exact JEE Main 2027 city-change notice placement', () => {
    it.each([{ dates: [] }, { dates: [sourceDate] }])('appears once regardless of issuer calendar availability', async ({ dates }) => {
        mock(jee, dates);
        for (const page of [await overview(jee.slug), await section(jee.slug, 'dates'), await section(jee.slug, 'application'), await section(jee.slug, 'admit-card')]) {
            const html = renderToStaticMarkup(page);
            expect(html.split(title)).toHaveLength(2);
            expect(html).toContain('20270102685787604.pdf');
        }
    });
    it('does not appear on results, other exams, or an earlier cycle', async () => {
        mock(jee);
        expect(renderToStaticMarkup(await section(jee.slug, 'result'))).not.toContain(title);
        mock({ ...jee, examYear: 2026 });
        expect(renderToStaticMarkup(await overview(jee.slug))).not.toContain(title);
        expect(renderToStaticMarkup(await section(jee.slug, 'dates'))).not.toContain(title);
        mock({ ...jee, slug: 'other-exam', shortName: 'OTHER', name: 'Other test' });
        expect(renderToStaticMarkup(await overview('other-exam'))).not.toContain(title);
    });
});
