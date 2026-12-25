import { beforeEach,describe,expect,it,vi } from 'vitest';
import { resolveCourseFilters } from '@/services/course.service';
const mocks=vi.hoisted(()=>({category:vi.fn(),exam:vi.fn()}));
vi.mock('@/db/repositories/course.repository',async original=>({...await original<typeof import('@/db/repositories/course.repository')>(),getCourseCategoryBySlug:mocks.category}));
vi.mock('@/db/repositories/exam.repository',async original=>({...await original<typeof import('@/db/repositories/exam.repository')>(),findExamIdBySlug:mocks.exam}));
beforeEach(()=>{mocks.category.mockReset().mockResolvedValue(null);mocks.exam.mockReset().mockResolvedValue(null);});
describe('course reference resolution',()=>{
    it('retains unavailable category and exam scopes, including hidden exam lookup',async()=>{
        expect(await resolveCourseFilters({q:'MBA',category:'unknown',exam:'hidden',feeMax:'0'})).toMatchObject({q:'MBA',feeMax:0,unresolvedFilters:['category','exam']});
        expect(mocks.category).toHaveBeenCalledWith('unknown');
        expect(mocks.exam).toHaveBeenCalledWith('hidden');
    });
    it('does not query malformed slugs and keeps a known authoritative level',async()=>{
        expect(await resolveCourseFilters({level:'malformed',exam:'bad slug',duration:'0'},{level:'Postgraduate'})).toMatchObject({level:'Postgraduate',unresolvedFilters:['exam','duration']});
        expect(mocks.exam).not.toHaveBeenCalled();
    });
    it('passes exact resolved active IDs and zero recorded fee without dropping active filters',async()=>{
        mocks.category.mockResolvedValue({_id:'category-id'});mocks.exam.mockResolvedValue('exam-id');
        expect(await resolveCourseFilters({category:'engineering',exam:'jee-main',mode:'Full Time',level:'Undergraduate',duration:'48',feeMax:'0'})).toMatchObject({
            categoryId:'category-id',examId:'exam-id',studyMode:'Full Time',level:'Undergraduate',durationMax:48,feeMax:0,
        });
    });
});
