import { afterEach, describe, expect, it, vi } from 'vitest';
import { examDateRange, examDateSource, selectExamCalendar, type PublicExamDate } from '@/lib/exam-calendar-display';
import { isHomeCalendarRowEligible } from '@/config/home-upcoming-dates';

const row:PublicExamDate={examShortName:'JEE Main',examYear:2028,event:'Application',startDate:'2027-12-01T18:30:00.000Z',endDate:'2027-12-03T18:20:00.000Z',sourceUrl:'https://www.nta.gov.in/notice.pdf',sourceRetrievedAt:'2027-11-01T00:00:00.000Z'};
const legacy='Issuer: https://www.nta.gov.in/notice.pdf; reviewed 2027-11-01. End time in IST.';
describe('structured exam event issuer evidence',()=>{
    afterEach(()=>vi.useRealTimers());
    const clock=()=>vi.setSystemTime(new Date('2027-11-02T00:00:00.000Z'));
    it('uses exact issuer, recorded checked date and date-only precision without a legacy description',()=>{
        clock();
        expect(examDateSource(row)).toEqual({url:row.sourceUrl,reviewed:'2027-11-01',kind:'structured'});
        expect(examDateRange(row)).toBe('2 Dec 2027 to 3 Dec 2027');
        expect(examDateRange({...row,description:'End time in IST.'})).not.toMatch(/pm|IST/);
        expect(selectExamCalendar([{...row,sourceUrl:undefined,sourceRetrievedAt:undefined},row],2028)).toEqual([row]);
    });
    it('rejects wrong issuer, credentials, query tokens, invalid/future checked date, invalid range and another cycle',()=>{
        clock();
        for(const variant of [
            {sourceUrl:'https://www.nta.gov.in.example.org/notice'},{sourceUrl:'https://name:pass@www.nta.gov.in/notice'},
            {sourceUrl:'https://www.nta.gov.in/notice?token=secret'},{sourceRetrievedAt:'2027-02-30'},
            {sourceRetrievedAt:'2027-11-03'},{sourceRetrievedAt:undefined},{sourceUrl:undefined},
            {startDate:'2027-02-30'},{startDate:'2026-12-31'},{endDate:'2029-01-01'},
            {endDate:'2027-11-30'},{examShortName:'CAT'},{description:'Synthetic example'},
            {examYear:2027.5},
        ]) expect(examDateSource({...row,...variant})).toBeNull();
    });
    it('retains legacy historical precision only when structured attribution corroborates exactly',()=>{
        clock();
        expect(examDateSource({...row,description:legacy})?.kind).toBe('legacy');
        expect(examDateRange({...row,description:legacy})).toMatch(/11:50\s*pm IST/i);
        expect(examDateSource({...row,description:legacy,sourceUrl:'https://www.nta.gov.in/other.pdf'})).toBeNull();
        expect(examDateSource({...row,description:legacy,sourceRetrievedAt:undefined})).toBeNull();
        expect(examDateSource({...row,description:legacy,sourceRetrievedAt:undefined,sourceUrl:undefined})?.kind).toBe('legacy');
    });
    it('preserves reviewed special schedule precedence and exact linked exam identity',()=>{
        clock();
        expect(selectExamCalendar([row],2028,{preserveReviewedOverride:true})).toEqual([]);
        expect(selectExamCalendar([{...row,description:legacy}],2028,{preserveReviewedOverride:true})).toHaveLength(1);
        expect(selectExamCalendar([row],2028,{expectedShortName:'NEET UG'})).toEqual([]);
        const special={...row,examYear:2027,startDate:'2027-02-03',endDate:undefined,sourceRetrievedAt:'2026-12-25'};
        expect(isHomeCalendarRowEligible(special)).toBe(false);
        expect(isHomeCalendarRowEligible({...special,description:'Issuer: https://www.nta.gov.in/notice.pdf; reviewed 2026-12-25.'})).toBe(true);
    });
});
