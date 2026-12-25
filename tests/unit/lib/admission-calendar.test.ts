import { describe, expect, it } from 'vitest';
import {
    admissionCalendarMonths, formatAdmissionMonth, admissionEventBounds, admissionEventStatus, admissionPrecisionNote, filterAdmissionCalendar,
    formatAdmissionDate, indianCalendarDay, parseAdmissionDate,
    type AdmissionCalendarEvent,
} from '@/lib/admission-calendar';

const event: AdmissionCalendarEvent = {
    id: 'exam-test-date', kind: 'exam', category: 'Engineering', subject: 'Exam A', title: 'Examination',
    authority: 'Official authority', cycle: '2027 cycle', start: '2027-02-03', isApplicationWindow: false,
    tentative: false, sourceUrl: 'https://jeeadv.ac.in/', portalUrl: 'https://jeeadv.ac.in/',
    reviewedOn: '2026-12-26', detailHref: '/exams/jee-advanced/dates',
};

describe('admission calendar India-time precision', () => {
    it('validates only real Indian dates and explicitly sourced +05:30 times', () => {
        expect(parseAdmissionDate('2028-02-29')?.precision).toBe('date');
        expect(parseAdmissionDate('2027-02-29')).toBeNull();
        expect(parseAdmissionDate('2027-04-31')).toBeNull();
        expect(parseAdmissionDate('2027-01-01T12:00:00Z')).toBeNull();
        expect(parseAdmissionDate('2027-01-01T12:00:00')).toBeNull();
        expect(parseAdmissionDate('2027-01-01T24:00:00+05:30')).toBeNull();
        expect(parseAdmissionDate('2027-01-03T14:00:00+05:30')?.precision).toBe('time');
        expect(formatAdmissionDate('2027-01-03T14:00:00+05:30')).toContain('2:00 PM IST');
        expect(formatAdmissionDate('2027-01-03')).not.toContain(':');
    });

    it('retains date-only entries through the actual IST day without inferring a cutoff time', () => {
        expect(indianCalendarDay(Date.parse('2027-02-02T18:30:00Z'))).toBe('2027-02-03');
        expect(admissionEventStatus(event, Date.parse('2027-02-02T18:29:59Z'))).toBe('upcoming');
        expect(admissionEventStatus(event, Date.parse('2027-02-02T18:30:00Z'))).toBe('current');
        expect(admissionEventStatus(event, Date.parse('2027-02-03T18:29:59Z'))).toBe('current');
        expect(admissionEventStatus(event, Date.parse('2027-02-03T18:30:00Z'))).toBe('past');
        expect(admissionPrecisionNote(event)).toContain('no cutoff time');
    });

    it('uses exact timed boundaries and supports a mixed-precision window without inventing a time', () => {
        const mixed = { ...event, start: '2027-01-05', end: '2027-02-03T23:50:00+05:30', isApplicationWindow: true };
        expect(admissionPrecisionNote(mixed)).toContain('other boundary has date-only precision');
        expect(admissionEventStatus(mixed, Date.parse('2027-02-03T18:19:59Z'))).toBe('current');
        expect(admissionEventStatus(mixed, Date.parse('2027-02-03T18:20:00Z'))).toBe('past');
        expect(admissionEventBounds({ ...event, start: '2027-02-03T10:30:00+05:30', end: '2027-02-03' })).not.toBeNull();
        expect(admissionEventBounds({ ...event, start: '2027-02-04', end: '2027-02-03' })).toBeNull();
    });

    it('filters by category, source confidence and India-time status, ordering current windows by next relevant boundary', () => {
        const scholarship = { ...event, id: 'scholarship-test', kind: 'scholarship' as const, category: 'Scholarships' as const, subject: 'Scholarship A', start: '2026-06-01', end: '2026-12-31' };
        const tentative = { ...event, id: 'exam-tentative', start: '2026-12-28', tentative: true };
        const past = { ...event, id: 'exam-past', start: '2026-12-06', category: 'Law' as const };
        const now = Date.parse('2026-12-26T08:00:00+05:30');
        const all = [scholarship, event, past, tentative];
        const filters = { view: 'upcoming' as const, category: 'all' as const, confidence: 'all' as const, query: '' };
        expect(filterAdmissionCalendar(all, filters, now).map((row) => row.id)).toEqual(['exam-tentative', 'scholarship-test', 'exam-test-date']);
        expect(filterAdmissionCalendar(all, { ...filters, view: 'past', category: 'Law' }, now).map((row) => row.id)).toEqual(['exam-past']);
        expect(filterAdmissionCalendar(all, { ...filters, confidence: 'tentative' }, now).map((row) => row.id)).toEqual(['exam-tentative']);
        expect(filterAdmissionCalendar(all, { ...filters, query: 'scholarship' }, now).map((row) => row.id)).toEqual(['scholarship-test']);
    });

    it('selects months by exact source overlap without changing date precision or inferring an opening time', () => {
        const span = { ...event, id: 'scholarship-span', start: '2026-11-15', end: '2027-01-02T16:00:00+05:30' };
        const invalid = { ...event, id: 'invalid', start: '2027-02-30' };
        const filters = { view: 'all' as const, category: 'all' as const, confidence: 'all' as const, query: '' };
        expect(admissionCalendarMonths([span, event, invalid])).toEqual(['2026-11','2026-12','2027-01','2027-02']);
        expect(formatAdmissionMonth('2026-12')).toBe('December 2026');
        expect(filterAdmissionCalendar([span, event], {...filters, month:'2026-12'}, Date.parse('2026-12-26'))).toEqual([span]);
        expect(filterAdmissionCalendar([span, event], {...filters, month:'2027-02'}, Date.parse('2026-12-26'))).toEqual([event]);
        expect(filterAdmissionCalendar([span, event], {...filters, month:'2027-13'}, Date.parse('2026-12-26'))).toEqual([]);
        expect(admissionPrecisionNote(span)).toContain('other boundary has date-only precision');
    });
});
