import { describe, expect, it } from 'vitest';
import { createPlan, type PlanStatus } from '@/lib/admission-planner';
import { buildPlannerCalendar, calendarEligiblePlans, escapeCalendarText, foldCalendarLine } from '@/lib/planner-calendar';

const now = new Date('2026-12-25T18:00:00.000Z');
const dated = createPlan({ college: 'Example College', programme: 'B.Tech', targetDate: '2028-02-29' }, 'dated');

describe('personal iCalendar export', () => {
    it('exports only active manually-entered dates as timezone-independent one-day events', () => {
        const undated = { ...dated, id: 'undated', targetDate: '' };
        const closed = { ...dated, id: 'closed', status: 'closed' as const };
        const enrolled = { ...dated, id: 'enrolled', status: 'enrolled' as const };
        const invalid = { ...dated, id: 'invalid', targetDate: '2027-02-29' };
        const all = [dated, undated, closed, enrolled, invalid];
        expect(calendarEligiblePlans(all)).toEqual([dated]);
        const ics = buildPlannerCalendar(all, now);
        expect(ics).toContain('BEGIN:VCALENDAR\r\nVERSION:2.0');
        expect(ics).toContain('DTSTAMP:20261225T180000Z\r\n');
        expect(ics).toContain('DTSTART;VALUE=DATE:20280229\r\n');
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
        expect(ics).toContain('UID:dated@admission-sathi-planner.local\r\n');
        expect(ics).not.toContain('VALARM');
        expect(ics).not.toContain('ATTENDEE');
        expect(ics).not.toContain('ORGANIZER');
        expect(ics.replace(/\r\n /g, '')).toContain('Not an official admission deadline');
        expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    });

    it('excludes past personal dates unless explicitly included and labels them without changing calendar precision', () => {
        const past = { ...dated, id: 'past', targetDate: '2020-01-02', status: 'applied' as const };
        const today = { ...dated, id: 'today', targetDate: '2026-12-25' };
        const snapshot = new Date(2026, 11, 25, 12);
        expect(calendarEligiblePlans([past, today, dated], '2026-12-25')).toEqual([today, dated]);
        expect(calendarEligiblePlans([past, today, dated], '2026-12-25', true)).toEqual([past, today, dated]);
        expect(buildPlannerCalendar([past, today, dated], snapshot)).not.toContain('20200102');
        const historical = buildPlannerCalendar([past, today, dated], snapshot, true).replace(/\r\n /g, '');
        expect(historical).toContain('DTSTART;VALUE=DATE:20200102');
        expect(historical).toContain('SUMMARY:[Past personal date] Personal target:');
        expect(historical).toContain('not an upcoming task');
        expect(historical).toContain('DTSTART;VALUE=DATE:20261225');
    });

    it('omits ambiguous duplicate local UIDs, invalid status and empty labels without mutating input', () => {
        const valid = { ...dated, id: 'unique' };
        const duplicate = { ...dated, targetDate: '2029-01-01', college: 'Other name' };
        const invalidStatus = { ...dated, id: 'invalid-status', status: 'unrecognized' as PlanStatus };
        const empty = { ...dated, id: 'empty', college: '   ' };
        const items = [dated, duplicate, invalidStatus, empty, valid];
        const before = JSON.stringify(items);
        expect(calendarEligiblePlans(items, '2026-12-25')).toEqual([valid]);
        const ics = buildPlannerCalendar(items, now);
        expect(ics).not.toContain('UID:dated@');
        expect(ics).toContain('UID:unique@');
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
        expect(JSON.stringify(items)).toBe(before);
    });

    it('escapes newlines and delimiter characters instead of injecting calendar properties', () => {
        const text = 'College, One;\\nName\r\nATTENDEE:mailto:fake@test.test';
        expect(escapeCalendarText(text)).toBe('College\\, One\\;\\\\nName\\nATTENDEE:mailto:fake@test.test');
        const ics = buildPlannerCalendar([{ ...dated, college: text }], now).replace(/\r\n /g, '');
        expect(ics).not.toContain('\r\nATTENDEE:');
        expect(ics).toContain('SUMMARY:Personal target: College\\, One');
    });

    it('folds by UTF-8 octets with valid continuation whitespace and no split Unicode code points', () => {
        const input = 'SUMMARY:' + 'विद्यालय🎓'.repeat(40);
        const folded = foldCalendarLine(input);
        for (const line of folded.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
        expect(folded.split('\r\n').slice(1).every((line) => line.startsWith(' '))).toBe(true);
        expect(folded.replace(/\r\n /g, '')).toBe(input);
    });
});
