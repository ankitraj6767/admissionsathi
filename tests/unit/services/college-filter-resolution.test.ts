import { describe, expect, it, vi } from 'vitest';
import { resolveCollegeFilters } from '@/services/college.service';
const mocks=vi.hoisted(()=>({state:vi.fn().mockResolvedValue(null),city:vi.fn().mockResolvedValue(null),category:vi.fn().mockResolvedValue(null),course:vi.fn().mockResolvedValue(null),exam:vi.fn().mockResolvedValue(null)}));
vi.mock('@/db/repositories/geo.repository',async(original)=>({...await original<typeof import('@/db/repositories/geo.repository')>(),getStateBySlug:mocks.state,getCityBySlug:mocks.city}));
vi.mock('@/db/repositories/course.repository',async(original)=>({...await original<typeof import('@/db/repositories/course.repository')>(),getCourseCategoryBySlug:mocks.category,findCourseIdBySlug:mocks.course}));
vi.mock('@/db/repositories/exam.repository',async(original)=>({...await original<typeof import('@/db/repositories/exam.repository')>(),findExamIdBySlug:mocks.exam}));

describe('public college filter resolution', () => {
    it('marks unknown references instead of silently listing all colleges',async()=>{
        expect(await resolveCollegeFilters({state:'unknown',course:'unknown',exam:'unknown',category:'unknown',city:'unknown'})).toMatchObject({
            unresolvedFilters:expect.arrayContaining(['state','course','exam','category','city']),
        });
    });
    it('honors canonical context overrides, actual facet ids and zero rupee budgets',async()=>{
        const result=await resolveCollegeFilters({state:'ignored',city:'known',feeMax:'0'}, {stateId:'route-state'}, { states:[], cities:[{id:'city-id',label:'Known',value:'known',count:1}],categories:[] });
        expect(result).toMatchObject({stateId:'route-state',cityId:'city-id',feeMax:0});
        expect(result.unresolvedFilters).toBeUndefined();
    });
    it('does not query malformed slug selectors and retains unsupported values as invalid',async()=>{
        mocks.state.mockClear();
        const result=await resolveCollegeFilters({state:'bad/slug',mode:'made-up',rating:'15'});
        expect(result.unresolvedFilters).toEqual(expect.arrayContaining(['state','mode','rating']));
        expect(mocks.state).not.toHaveBeenCalled();
    });
});
