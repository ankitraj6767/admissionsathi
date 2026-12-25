import { describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({exam:vi.fn(),search:vi.fn()}));
vi.mock('@/db/repositories/content.repository',()=>({
    searchArticlePassages:vi.fn().mockResolvedValue([]),searchFaqPassages:vi.fn().mockResolvedValue([]),searchNewsPassages:vi.fn().mockResolvedValue([]),searchResourcePassages:vi.fn().mockResolvedValue([]),
}));
vi.mock('@/db/repositories/exam.repository',()=>({getExamBySlug:mocks.exam,listExams:vi.fn().mockResolvedValue({items:[]}),listFeaturedExams:vi.fn().mockResolvedValue([])}));
vi.mock('@/services/search.service',()=>({globalSearch:mocks.search}));
vi.mock('@/db/repositories/college.repository',()=>({getCollegeBySlug:vi.fn(),listColleges:vi.fn().mockResolvedValue({items:[]}),listFeaturedColleges:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/course.repository',()=>({getCourseBySlug:vi.fn(),listCourses:vi.fn().mockResolvedValue({items:[]}),listFeaturedCourses:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/finance.repository',()=>({getScholarshipBySlug:vi.fn(),listFeaturedScholarshipRows:vi.fn().mockResolvedValue([]),listProductsForProvider:vi.fn().mockResolvedValue([]),listPublishedLoanProviders:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/predictor.repository',()=>({getPredictorBySlug:vi.fn(),listPredictors:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/settings.repository',()=>({findSettingValue:vi.fn().mockResolvedValue(null)}));
vi.mock('@/services/settings.service',()=>({getSettings:vi.fn().mockResolvedValue({}),readBool:vi.fn(),readString:vi.fn()}));
import { retrieveContext } from '@/services/ai.service';
import { baseExamSourceFingerprint } from '@/lib/exam-base-schedule';
const generic={slug:'other-exam',name:'Other Exam',shortName:'OTHER',conductingBody:'Issuer',officialWebsite:'https://issuer.edu.in/',examYear:2027,status:'published',registrationEnd:new Date('2027-01-10'),examDateFrom:new Date('2027-02-03'),scheduleSourceUrl:'https://issuer.edu.in/notice.pdf',scheduleSourceRetrievedAt:new Date('2026-01-01'),scheduleSourceNote:'private editor note'};
function setup(exam:Record<string,unknown>){
    mocks.exam.mockResolvedValue(exam);
    mocks.search.mockResolvedValue({groups:[{hits:[{type:'exam',label:exam.name,url:'/exams/'+exam.slug,id:'fixture'}]}]});
}
describe('AI retrieval uses bounded actual base schedule attribution',()=>{
    it('mentions exact source/last checked for the current bound date set; stale source withheld',async()=>{
        const reviewed={...generic,scheduleSourceFingerprint:baseExamSourceFingerprint(generic)};
        setup(reviewed);
        const text=(await retrieveContext('Other exam registration date')).map(item=>item.text).join('\n');
        expect(text).toContain('Recorded catalogue registration ends');
        expect(text).toContain('https://issuer.edu.in/notice.pdf');expect(text).toContain('Recorded source checked on');
        expect(text).not.toContain('private editor note');
        setup({...reviewed,registrationEnd:new Date('2027-01-11')});
        const stale=(await retrieveContext('Other exam registration date')).map(item=>item.text).join('\n');
        expect(stale).toContain('not issuer-verified');expect(stale).not.toContain('https://issuer.edu.in/notice.pdf');
    });
    it('never offers competing base dates for special issuer calendar',async()=>{
        const gate={...generic,slug:'gate',name:'GATE Exam',shortName:'GATE',officialWebsite:'https://gate2027.iitm.ac.in/',scheduleSourceUrl:'https://gate2027.iitm.ac.in/base-notice'};
        setup({...gate,scheduleSourceFingerprint:baseExamSourceFingerprint(gate)});
        const text=(await retrieveContext('GATE exam registration date')).map(item=>item.text).join('\n');
        expect(text).toContain('Cycle-specific schedule');expect(text).not.toContain('base-notice');expect(text).not.toContain('Recorded catalogue registration ends');
    });
});
