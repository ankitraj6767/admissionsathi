import { describe, expect, it } from 'vitest';
import { examCalendarPhase, examDateRange, examDateSource, selectExamCalendar, type PublicExamDate } from '@/lib/exam-calendar-display';
import { selectHomeUpcomingDates } from '@/config/home-upcoming-dates';
import { jeeMain2027Schedule } from '@/config/exam-calendar-2027';
const row:PublicExamDate={examYear:2027,examShortName:'JEE Main',event:'Session 2 application window',sessionLabel:'Session 2',
    startDate:'2027-01-04T18:30:00Z',endDate:'2027-02-03T18:20:00Z',description:'Issuer: https://www.nta.gov.in/uploads/bulletin.pdf; reviewed 2026-12-26. Start date only; no time stated. End time in IST.',isKeyDate:true};
describe('source-linked public calendar',()=>{
    it('renders date-only starts and precise Indian deadline times',()=>{
        expect(examDateRange(row)).toMatch(/5 Jan 2027 to 3 Feb 2027, 11:50\s*pm IST/i);
        expect(examDateRange({...row,description:'Editorial note'})).not.toContain('11:50');
    });
    it('rejects spoofed source URLs and explicit demo descriptions',()=>{
        expect(examDateSource({...row,description:row.description!.replace('www.nta.gov.in','www.nta.gov.in.example.org')})).toBeNull();
        expect(examDateSource(row)?.reviewed).toBe('2026-12-26');
        expect(selectExamCalendar([{...row,description:'Demonstration values'}, {...row,examYear:2026}],2027)).toEqual([]);
    });
    it('prefers sourced records without duplicate or other-cycle rows',()=>{
        expect(selectExamCalendar([row,{...row},{...row,description:'Legacy row'},{...row,examYear:2026}],2027)).toEqual([row]);
        expect(selectExamCalendar([{...row,isTentative:true}],2027)[0]?.isTentative).toBe(true);
    });
    it('includes source-backed previously withheld JEE Main homepage date',()=>{
        expect(selectHomeUpcomingDates([row],{limit:8,keyDatesOnly:true})).toEqual([row]);
        expect(selectHomeUpcomingDates([{...row,description:'Legacy row'}],{limit:8,keyDatesOnly:true})).toEqual([]);
    });
    it('uses inclusive Indian calendar days, not guessed opening or closing times', () => {
        const now = new Date('2027-01-04T19:00:00Z'); // 5 Jan, 00:30 IST
        expect(examCalendarPhase(row.startDate, row.endDate, now)).toBe('today');
        expect(examCalendarPhase('2027-01-04', undefined, now)).toBe('past');
        expect(examCalendarPhase('2027-01-06', undefined, now)).toBe('future');
        expect(examCalendarPhase('2027-01-06', '2027-01-02', now)).toBe('unknown');
        expect(examCalendarPhase(undefined, undefined, now)).toBe('unknown');
        expect(examDateSource({...row, description: row.description!.replace('2026-12-26','2026-02-30')})).toBeNull();
    });
    it('retains both source-backed fallback JEE sessions',()=>{
        const s=jeeMain2027Schedule('jee-main',2027)!;
        expect(s.examDates).toContain('January');
        expect(s.session2.examDates).toBe('April 2-7, 2027');
        expect(s.session2.regularCloses.iso).toBe('2027-02-03T23:50:00+05:30');
    });
});
