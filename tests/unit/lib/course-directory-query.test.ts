import { describe,expect,it } from 'vitest';
import { courseNumericFilter, invalidCourseFilterKeys, normalizeCourseSearchParams, recordedCourseFee } from '@/lib/course-directory-query';
describe('course directory query and recorded fees',()=>{
    it('safely handles Next repeated keys, bounded search and page and supported filters',()=>{
        expect(normalizeCourseSearchParams({q:['B.Tech','ignored'],category:['engineering','law'],level:'Undergraduate',feeMax:'0',sort:'fee-low',page:'999999',privateToken:'not-public'}))
            .toEqual({q:'B.Tech',category:'engineering',level:'Undergraduate',feeMax:'0',sort:'fee-low',page:'10000'});
        expect(normalizeCourseSearchParams(new URLSearchParams('q=physics&mode=Online&mode=Hybrid&page=-10&sort=unknown'))).toEqual({q:'physics',mode:'Online'});
    });
    it('retains invalid facet intent for a narrow recovery rather than broadening',()=>{
        const p=normalizeCourseSearchParams({level:'UG,PG',mode:'Unknown',category:'../hidden',exam:'bad exam',duration:'0',feeMax:'-1'});
        expect(invalidCourseFilterKeys(p)).toEqual(['level','mode','category','exam','duration','feeMax']);
        expect(courseNumericFilter('0','fee')).toBe(0);
        expect(courseNumericFilter('100.25','fee')).toBe(100.25);
        expect(courseNumericFilter('0','duration')).toBeUndefined();
        expect(courseNumericFilter('1e3','fee')).toBeUndefined();
    });
    it('keeps foreign, zero and unknown recorded currency explicitly distinct',()=>{
        expect(recordedCourseFee(0,'INR')).toBe('₹0');
        expect(recordedCourseFee(1234.5,'USD')).toMatch(/\$1,234.5/);
        expect(recordedCourseFee(0,undefined)).toBe('0 (currency not recorded)');
        expect(recordedCourseFee(undefined,'INR')).toBe('Not recorded');
    });
});
