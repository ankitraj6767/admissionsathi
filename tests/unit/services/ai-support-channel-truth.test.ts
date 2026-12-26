import { describe,expect,it,vi } from 'vitest';
const mocks=vi.hoisted(()=>({settings:vi.fn()}));
vi.mock('@/db/repositories/content.repository',()=>({searchArticlePassages:vi.fn().mockResolvedValue([]),searchFaqPassages:vi.fn().mockResolvedValue([]),searchNewsPassages:vi.fn().mockResolvedValue([]),searchResourcePassages:vi.fn().mockResolvedValue([])}));
vi.mock('@/services/search.service',()=>({globalSearch:vi.fn().mockResolvedValue({groups:[]})}));
vi.mock('@/db/repositories/exam.repository',()=>({getExamBySlug:vi.fn(),listExams:vi.fn().mockResolvedValue({items:[]}),listFeaturedExams:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/college.repository',()=>({getCollegeBySlug:vi.fn(),listColleges:vi.fn().mockResolvedValue({items:[]}),listFeaturedColleges:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/course.repository',()=>({getCourseBySlug:vi.fn(),listCourses:vi.fn().mockResolvedValue({items:[]}),listFeaturedCourses:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/finance.repository',()=>({getScholarshipBySlug:vi.fn(),listFeaturedScholarshipRows:vi.fn().mockResolvedValue([]),listProductsForProvider:vi.fn().mockResolvedValue([]),listPublishedLoanProviders:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/predictor.repository',()=>({getPredictorBySlug:vi.fn(),listPredictors:vi.fn().mockResolvedValue([])}));
vi.mock('@/db/repositories/settings.repository',()=>({findSettingValue:vi.fn().mockResolvedValue(null)}));
vi.mock('@/services/settings.service',()=>({getSettings:mocks.settings,readBool:vi.fn(),readString:(settings:Record<string,unknown>,key:string,fallback='')=>typeof settings[key]==='string'&&settings[key]?settings[key]:fallback}));
import { retrieveContext } from '@/services/ai.service';
const ask=async()=> (await retrieveContext('How can I contact support by phone, email or WhatsApp?')).filter(p=>p.kind==='contact').map(p=>p.text).join('\n');
describe('AI support contact truth',()=>{
    it('does not infer WhatsApp from phone or resurrect explicitly blank support email',async()=>{
        mocks.settings.mockResolvedValue({'contact.phone':'+91 98765 43210','contact.email':'','contact.whatsappNumber':''});
        const result=await ask();
        expect(result).toContain('Support phone: +91 98765 43210');expect(result).not.toContain('WhatsApp:');expect(result).not.toContain('Email:');expect(result).not.toContain('info@admissionsathi.org');
    });
    it('reports only valid independently configured channels; no fake fallback on outage',async()=>{
        mocks.settings.mockResolvedValue({'contact.phone':'*123#','contact.email':'help@college.edu','contact.whatsappNumber':'+91 98765 43210'});
        const text=await ask();expect(text).toContain('WhatsApp: +91 98765 43210');expect(text).toContain('Email: help@college.edu');expect(text).not.toContain('*123#');
        mocks.settings.mockRejectedValue(new Error('synthetic outage'));
        const unavailable=await ask();expect(unavailable).toContain('Current configured support channels could not be loaded');expect(unavailable).not.toContain('info@admissionsathi.org');
    });
});
