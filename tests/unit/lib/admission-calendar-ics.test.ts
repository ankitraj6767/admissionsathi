import { describe, expect, it } from 'vitest';
import { loadAdmissionCalendarData } from '@/lib/admission-calendar-data';
import { buildAdmissionCalendarIcs } from '@/lib/admission-calendar-ics';

const data = loadAdmissionCalendarData();
const now = new Date('2026-12-26T04:00:00Z');
const byId = (id: string) => data.events.find((event) => event.id === id)!;
const unfold = (ics: string) => ics.replace(/\r\n /g, '');

describe('explicit reviewed admission calendar export', () => {
    it('converts only stated IST times to exact UTC and marks tentative events', () => {
        const ics = buildAdmissionCalendarIcs([byId('exam-xat-exam'), byId('exam-bitsat-form')], now);
        expect(ics).toContain('DTSTART:20270103T083000Z\r\n');
        expect(ics).toContain('DTEND:20270103T113000Z\r\n');
        expect(ics).toContain('DTSTART;VALUE=DATE:20261228\r\n');
        expect(ics).toContain('STATUS:TENTATIVE');
        expect(ics).toContain('STATUS:CONFIRMED');
        expect(unfold(ics)).toContain('[Tentative] BITSAT');
        expect(unfold(ics)).toContain('https://admissions.bits-pilani.ac.in/FD/FD.html');
        expect(ics).not.toContain('VALARM');
        expect(ics).not.toContain('ATTENDEE');
        expect(ics).not.toContain('ORGANIZER');
        expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    });

    it('preserves inclusive date-only exam spans as exclusive all-day DTEND values', () => {
        const ics = buildAdmissionCalendarIcs([byId('exam-jee-main-s1-exam1')], now);
        expect(ics).toContain('DTSTART;VALUE=DATE:20270120\r\n');
        expect(ics).toContain('DTEND;VALUE=DATE:20270125\r\n');
        expect(ics).not.toContain('DTSTART:');
    });

    it('exports mixed precision application windows as distinct markers with no invented time', () => {
        const ics = buildAdmissionCalendarIcs([byId('exam-jee-main-s2-registration')], now);
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
        expect(ics).toContain('DTSTART;VALUE=DATE:20270105\r\n');
        expect(ics).toContain('DTSTART:20270203T182000Z\r\n');
        expect(ics).not.toContain('DTEND');
        expect(unfold(ics)).toContain('other boundary has date-only precision');
    });

    it('exports a scholarship deadline date marker, not a guessed cutoff hour or its months-long window', () => {
        const ics = buildAdmissionCalendarIcs([byId('scholarship-pragati-scholarship-girls')], now);
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
        expect(ics).toContain('DTSTART;VALUE=DATE:20261231\r\n');
        expect(ics).not.toContain('DTSTART:');
        expect(ics).not.toContain('DTEND');
        expect(unfold(ics)).toContain('no cutoff time is inferred');
        expect(unfold(ics)).toContain('not a personal target or an automatic reminder');
    });

    it('does not duplicate selected rows and folds every physical line at 75 UTF-8 octets', () => {
        const selected = byId('scholarship-top-class-education-disabilities');
        const ics = buildAdmissionCalendarIcs([selected, selected], now);
        expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
        for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    });
});
