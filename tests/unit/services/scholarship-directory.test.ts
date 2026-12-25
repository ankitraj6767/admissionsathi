import { beforeEach, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({paginate:vi.fn(),course:vi.fn(),state:vi.fn()}));
vi.mock('@/db/repositories/finance.repository',()=>({paginateScholarships:mocks.paginate}));
vi.mock('@/db/repositories/course.repository',()=>({findCourseIdBySlug:mocks.course}));
vi.mock('@/db/repositories/geo.repository',()=>({getStateBySlug:mocks.state}));
vi.mock('@/db/repositories/base.repository',()=>({toPlain:(value:unknown)=>value}));
vi.mock('@/lib/cache',()=>({cached:(fn:unknown)=>fn,CACHE_TAGS:{},CACHE_TTL:{}}));
import { searchScholarships } from '@/services/finance.service';
import { excludedScholarshipDemos, sourceOnlyScholarshipIdentities } from '@/lib/scholarship-catalogue';
beforeEach(()=>{
    vi.resetAllMocks();
    mocks.paginate.mockResolvedValue({items:[],page:1,pageSize:12,total:0,totalPages:1,hasNext:false,hasPrev:false});
    mocks.course.mockResolvedValue('course-id');mocks.state.mockResolvedValue({_id:'state-id'});
});
it('uses exact published filters before pagination, with multi-benefit and typed date conditions',async()=>{
    await searchScholarships({benefit:'Full Tuition,Partial Tuition',course:'b-tech',state:'delhi',deadlineFrom:'2026-12-01',deadlineTo:'2026-12-31',sort:'deadline'});
    expect(mocks.course).toHaveBeenCalledWith('b-tech');
    expect(mocks.state).toHaveBeenCalledWith('delhi');
    expect(mocks.paginate).toHaveBeenCalledWith({filter:{
        status:'published',isDeleted:{$ne:true},$nor:excludedScholarshipDemos,
        benefitType:{$in:['Full Tuition','Partial Tuition']},targetCourses:'course-id',targetStates:'state-id',
        $and:[{applicationDeadline:{$type:'date',$gte:new Date('2026-11-30T18:30:00Z'),$lt:new Date('2026-12-31T18:30:00Z')}},{$nor:sourceOnlyScholarshipIdentities}],
    },page:1,pageSize:12,sort:{applicationDeadline:1,_id:1}});
});
it('never silently drops a hidden/unresolved course or state, or invalid date filters',async()=>{
    mocks.course.mockResolvedValue(null);mocks.state.mockResolvedValue(null);
    expect((await searchScholarships({course:'hidden-course',state:'unknown'})).unresolved).toEqual(['course','state']);
    expect((await searchScholarships({deadlineFrom:'2026-13-01'})).unresolved).toEqual(['deadlineFrom']);
    expect(mocks.paginate).not.toHaveBeenCalled();
});
it('retains source-only verified references on unfiltered catalogue and reuses resolved course when supplied',async()=>{
    await searchScholarships({});
    expect(mocks.paginate.mock.calls[0][0].filter).toEqual({status:'published',isDeleted:{$ne:true},$nor:excludedScholarshipDemos});
    await searchScholarships({course:'b-tech'},'course-id');
    expect(mocks.course).not.toHaveBeenCalled();
    expect(mocks.paginate.mock.calls[1][0].filter.targetCourses).toBe('course-id');
});
