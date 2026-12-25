import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import ExamDetailPage from '@/app/(public)/exams/[slug]/page';
import ExamSectionPage from '@/app/(public)/exams/[slug]/[section]/page';
import { getExamDetail } from '@/services/exam.service';

vi.mock('@/services/exam.service', () => ({ getExamDetail: vi.fn() }));
vi.mock('@/components/exams/exam-tabs', () => ({ ExamTabs: () => null }));
vi.mock('@/components/analytics/view-count-tracker', () => ({ ViewCountTracker: () => null }));

const result = (slug: string, examYear: number) => ({
    exam: {
        _id: 'synthetic-exam',
        name: 'Example entrance exam',
        shortName: 'Entrance exam',
        slug,
        examYear,
        examDateFrom: new Date('2026-08-13T00:00:00Z'),
        examDateTo: new Date('2026-08-13T00:00:00Z'),
        conductingBody: 'Example body',
        officialWebsite: 'https://example.org',
    },
    dates: [{
        _id: 'synthetic-date',
        event: 'Unverified sample correction',
        startDate: new Date('2026-06-11T00:00:00Z'),
        isTentative: false,
        isKeyDate: true,
    }],
    colleges: { items: [] },
    papers: [],
    mocks: [],
    articles: [],
    predictors: [],
});

const getOverview = (slug: string) => ExamDetailPage({ params: Promise.resolve({ slug }) });
const getSchedule = (slug: string) => ExamSectionPage({ params: Promise.resolve({ slug, section: 'dates' }) });

function mockExam(slug: string, year: number) {
    vi.mocked(getExamDetail).mockResolvedValue(result(slug, year) as unknown as Awaited<ReturnType<typeof getExamDetail>>);
}

describe('verified JEE Main 2027 Session 1 schedule', () => {
    it.each([getOverview, getSchedule])('publishes the exact sourced deadline and hides placeholder dates', async (load) => {
        mockExam('jee-main', 2027);
        const html = renderToStaticMarkup(await load('jee-main'));
        expect(html).toContain('2026-11-29T23:50:00+05:30');
        expect(html).toContain('November 29, 2026 at 11:50 p.m. IST');
        expect(html).toContain('January 20–24 and January 28, 2027');
        expect(html).toContain('href="https://jeemain.nta.nic.in/"');
        expect(html).toContain('href="https://nta.ac.in/Download/Notice/Notice_20261127125048.pdf"');
        expect(html).not.toContain('https://example.org');
        expect(html).not.toContain('Unverified sample correction');
        expect(html).not.toContain('2026-08-13');
    });

    it.each([['jee-main', 2028], ['another-exam', 2027]] as const)(
        'leaves other cycles and exams alone: %s %s', async (slug, year) => {
            mockExam(slug, year);
            const overview = renderToStaticMarkup(await getOverview(slug));
            const schedule = renderToStaticMarkup(await getSchedule(slug));
            expect(overview).toContain('href="https://example.org"');
            expect(schedule).toContain('Schedule not published yet');
            expect(schedule).not.toContain('2026-11-29T23:50:00+05:30');
        },
    );
});


describe('live issuer schedule precedence',()=>{
    it.each([getOverview,getSchedule])('renders live Session 2 dates and no duplicate static fallback',async(load)=>{
        const fixture=result('jee-main',2027);
        // A source-linked event belongs to this exact published exam identity.
        // A generic parent short name cannot impersonate JEE Main merely by slug.
        const detail={...fixture,exam:{...fixture.exam,name:'Joint Entrance Examination Main',shortName:'JEE Main',conductingBody:'National Testing Agency',officialWebsite:'https://jeemain.nta.nic.in/'}};
        const sourced={_id:'official',examShortName:'JEE Main',examYear:2027,event:'Session 2 application window',sessionLabel:'Session 2',
            startDate:new Date('2027-01-04T18:30:00Z'),endDate:new Date('2027-02-03T18:20:00Z'),isKeyDate:true,isTentative:true,
            description:'Issuer: https://www.nta.gov.in/uploads/official.pdf; reviewed 2026-12-26. Start date only; no time stated. End time in IST.'};
        vi.mocked(getExamDetail).mockResolvedValue({...detail,dates:[...detail.dates,sourced]} as unknown as Awaited<ReturnType<typeof getExamDetail>>);
        const html=renderToStaticMarkup(await load('jee-main'));
        expect(html).toContain('Session 2 application window');
        expect(html).toMatch(/11:50\s*pm IST/i);
        expect(html).toContain('Tentative');
        expect(html).toContain('https://www.nta.gov.in/uploads/official.pdf');
        expect(html).not.toContain('JEE Main 2027: Session 1 and Session 2');
        expect(html).not.toContain('Unverified sample correction');
    });
    it.each([getOverview,getSchedule])('does not let an issuer row attached to a different exam identity suppress the reviewed cycle fallback',async(load)=>{
        const detail=result('jee-main',2027);
        const sourced={_id:'wrong-parent',examShortName:'JEE Main',examYear:2027,event:'Wrong parent issuer record',startDate:new Date('2027-01-04T18:30:00Z'),isKeyDate:true,isTentative:true,
            description:'Issuer: https://www.nta.gov.in/uploads/official.pdf; reviewed 2026-12-26.'};
        vi.mocked(getExamDetail).mockResolvedValue({...detail,dates:[sourced]} as unknown as Awaited<ReturnType<typeof getExamDetail>>);
        const html=renderToStaticMarkup(await load('jee-main'));
        expect(html).not.toContain('Wrong parent issuer record');
        expect(html).not.toContain('https://www.nta.gov.in/uploads/official.pdf');
        expect(html).toContain('2026-11-29T23:50:00+05:30');
    });
});
