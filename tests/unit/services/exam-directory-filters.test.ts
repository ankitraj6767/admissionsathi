import { beforeEach,describe,expect,it,vi } from 'vitest';
import { buildExamFilterGroups,resolveExamFilters } from '@/services/exam.service';
const mocks=vi.hoisted(()=>({years:vi.fn()}));
vi.mock('@/db/repositories/exam.repository',async original=>({...await original<typeof import('@/db/repositories/exam.repository')>(),listPublishedExamYears:mocks.years}));
vi.mock('@/lib/cache',async original=>({...await original<typeof import('@/lib/cache')>(),cached:(load:unknown)=>load,cachePublicFirstPage:(load:unknown)=>load}));
beforeEach(()=>mocks.years.mockReset().mockResolvedValue([2027,2026]));
describe('exam filters and actual cycle options',()=>{
    it('passes exact supported scope and fails closed for invalid enum/year',()=>{
        expect(resolveExamFilters({category:'Engineering',level:'National',mode:'Online (CBT)',year:'2027'})).toMatchObject({category:'Engineering',level:'National',mode:'Online (CBT)',year:2027});
        expect(resolveExamFilters({q:'NEET',category:'unknown',year:'0'})).toMatchObject({q:'NEET',unresolvedFilters:['category','year']});
    });
    it('uses one actual published-year read and single-select enum levels, not inferred annual options',async()=>{
        const groups=await buildExamFilterGroups();
        expect(mocks.years).toHaveBeenCalledTimes(1);
        expect(groups.find(group=>group.key==='year')).toEqual({key:'year',label:'Exam cycle year',type:'select',options:[{label:'2027',value:'2027'},{label:'2026',value:'2026'}]});
        expect(groups.find(group=>group.key==='level')?.type).toBe('radio');
    });
});
