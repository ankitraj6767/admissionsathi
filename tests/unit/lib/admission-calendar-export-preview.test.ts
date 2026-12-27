import {describe,expect,it} from 'vitest';
import {loadAdmissionCalendarData} from '@/lib/admission-calendar-data';
import {planAdmissionCalendarExport,buildAdmissionCalendarIcs} from '@/lib/admission-calendar-ics';
const data=loadAdmissionCalendarData();
const byId=(id:string)=>data.events.find(event=>event.id===id)!;
const now=new Date('2026-12-26T04:00:00Z');
describe('exact calendar preview planning matches serialized reviewed source entries',()=>{
    it('matches actual mixed precision, scholarship deadline, timed and inclusive date spans',()=>{
        const selected=[byId('exam-jee-main-s2-registration'),byId('scholarship-pragati-scholarship-girls'),byId('exam-xat-exam'),byId('exam-jee-main-s1-exam1')];
        const plan=planAdmissionCalendarExport(selected);
        expect(plan).toHaveLength(5);
        expect(plan.slice(0,2).map(e=>[e.occurrence.suffix,e.occurrence.start.raw,e.occurrence.start.precision,e.occurrence.end])).toEqual([
            ['start','2027-01-05','date',undefined],['end','2027-02-03T23:50:00+05:30','time',undefined],
        ]);
        expect(plan[2].occurrence).toMatchObject({suffix:'deadline',title:'Student application deadline',start:{raw:'2026-12-31',precision:'date'}});
        expect(plan[2].occurrence.end).toBeUndefined();
        expect(plan[3].occurrence).toMatchObject({suffix:'event',start:{precision:'time'},end:{precision:'time'}});
        expect(plan[4].occurrence).toMatchObject({suffix:'event',start:{raw:'2027-01-20',precision:'date'},end:{raw:'2027-01-24',precision:'date'}});
        const ics=buildAdmissionCalendarIcs(selected,now);
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(plan.length);
        for(const {event,occurrence} of plan)expect(ics.replace(/\r\n /g,'')).toContain(`UID:${event.id}-${occurrence.suffix}@admissionsathi-official-dates.local`);
        expect(ics).toContain('DTSTART;VALUE=DATE:20270105\r\n');
        expect(ics).toContain('DTSTART:20270203T182000Z\r\n');
        expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\n');
        expect(ics).toContain('DTEND;VALUE=DATE:20270125\r\n');
        expect(ics).not.toContain('VALARM');
    });
    it('uses the same dedup and invalid-source omission in plan and serialized file',()=>{
        const valid=byId('exam-xat-exam');
        const selected=[valid,valid,{...valid,id:'bad id'},{...valid,id:'bad-date',start:'not-a-date'},{...valid,id:'missing-deadline',kind:'scholarship' as const,end:undefined}];
        expect(planAdmissionCalendarExport(selected)).toHaveLength(1);
        const ics=buildAdmissionCalendarIcs(selected,now);
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
        expect(ics).not.toContain('bad-date');
        expect(ics).not.toContain('missing-deadline');
    });
});
