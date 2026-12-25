import { describe,expect,it } from 'vitest';
import { examCycleYear,invalidExamFilterKeys,normalizeExamSearchParams } from '@/lib/exam-directory-query';
describe('exam directory normalized cycle filters',()=>{
    it('bounds repeated Next query values, query size and page while retaining exact supported selections',()=>{
        expect(normalizeExamSearchParams({q:['JEE Main','second'],category:['Engineering','Medical'],mode:'Online (CBT)',year:'2027',sort:'upcoming',page:'999999',token:'private'}))
            .toEqual({q:'JEE Main',category:'Engineering',mode:'Online (CBT)',year:'2027',sort:'upcoming',page:'10000'});
        expect(normalizeExamSearchParams(new URLSearchParams('q=NEET&year=2027&year=2026&page=-1&sort=bogus'))).toEqual({q:'NEET',year:'2027'});
    });
    it('retains invalid enum and year intent, never converting it to an unfiltered search',()=>{
        const p=normalizeExamSearchParams({category:'invalid',level:'National,State',mode:'Online',year:'2027.5'});
        expect(invalidExamFilterKeys(p)).toEqual(['category','level','mode','year']);
        expect(examCycleYear('2027')).toBe(2027);
        for(const year of ['1999','2101','1e3','2027.0','-2027','0000'])expect(examCycleYear(year)).toBeUndefined();
    });
});
