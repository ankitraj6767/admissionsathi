import { renderToStaticMarkup } from 'react-dom/server';
import { describe,expect,it,vi } from 'vitest';
import ExamDetailPage from '@/app/(public)/exams/[slug]/page';
import ExamSectionPage from '@/app/(public)/exams/[slug]/[section]/page';
import { getExamDetail } from '@/services/exam.service';
import { baseExamSourceFingerprint } from '@/lib/exam-base-schedule';
vi.mock('@/services/exam.service',()=>({getExamDetail:vi.fn()}));
vi.mock('@/components/exams/exam-tabs',()=>({ExamTabs:()=>null}));
vi.mock('@/components/analytics/view-count-tracker',()=>({ViewCountTracker:()=>null}));
const generic={_id:'507f1f77bcf86cd799439011',slug:'other-exam',name:'Other Exam',shortName:'OTHER',conductingBody:'Issuer',officialWebsite:'https://issuer.edu.in/',examYear:2027,status:'published',registrationEnd:new Date('2027-01-10'),examDateFrom:new Date('2027-02-03'),scheduleSourceUrl:'https://issuer.edu.in/notice.pdf',scheduleSourceRetrievedAt:new Date('2026-01-01'),scheduleSourceNote:'private editor note'};
function mock(exam:Record<string,unknown>,dates:unknown[]=[]){
    vi.mocked(getExamDetail).mockResolvedValue({exam:{...exam,scheduleSourceFingerprint:exam.scheduleSourceFingerprint??baseExamSourceFingerprint(exam)},dates,colleges:{items:[]},papers:[],mocks:[],articles:[],predictors:[]} as unknown as Awaited<ReturnType<typeof getExamDetail>>);
}
const overview=(slug:string)=>ExamDetailPage({params:Promise.resolve({slug})});
const section=(slug:string,section:string)=>ExamSectionPage({params:Promise.resolve({slug,section})});
describe('base issuer schedule is a fallback, not an override',()=>{
    it('shows only recorded applicable dates and source when detailed calendar absent, not internal note',async()=>{
        mock(generic);
        for(const page of [await overview(generic.slug),await section(generic.slug,'dates')]){
            const html=renderToStaticMarkup(page);
            expect(html).toContain('Source-linked catalogue dates');
            expect(html).toContain('https://issuer.edu.in/notice.pdf');
            expect(html).toContain('2027-01-10');expect(html).toContain('2027-02-03');
            expect(html).not.toContain('private editor note');
        }
        const application=renderToStaticMarkup(await section(generic.slug,'application'));
        expect(application).toContain('2027-01-10');expect(application).not.toContain('2027-02-03');
        const result=renderToStaticMarkup(await section(generic.slug,'result'));
        expect(result).not.toContain('Recorded issuer notice');
        expect(result).toContain('No dates recorded for this step');
    });
    it('withholds a stale binding or special/pending source and gives sourced event calendar precedence',async()=>{
        mock({...generic,scheduleSourceFingerprint:'a'.repeat(64)});
        expect(renderToStaticMarkup(await section(generic.slug,'dates'))).not.toContain('https://issuer.edu.in/notice.pdf');
        const gate={...generic,slug:'gate',shortName:'GATE',officialWebsite:'https://gate2027.iitm.ac.in/',scheduleSourceUrl:'https://gate2027.iitm.ac.in/base-notice'};
        mock(gate);
        const gateHtml=renderToStaticMarkup(await section('gate','dates'));
        expect(gateHtml).toContain('https://gate2027.iitm.ac.in/important_dates');
        expect(gateHtml).not.toContain('base-notice');expect(gateHtml).not.toContain('2027-01-10');
        const neet={...generic,slug:'neet-pg',shortName:'NEET PG',examYear:2026,registrationEnd:new Date('2026-02-01'),examDateFrom:new Date('2026-04-01'),officialWebsite:'https://natboard.edu.in/',scheduleSourceUrl:'https://natboard.edu.in/base-notice'};
        mock(neet,[{_id:'event',examYear:2026,examShortName:'NEET PG',event:'Examination',description:'Issuer: https://natboard.edu.in/event-notice; reviewed 2026-01-01.',startDate:new Date('2026-04-02'),isKeyDate:true}]);
        const eventHtml=renderToStaticMarkup(await section('neet-pg','dates'));
        expect(eventHtml).toContain('event-notice');expect(eventHtml).not.toContain('base-notice');
    });
});
