import { describe, expect, it } from 'vitest';
import { parseExplicitBookingTime, parseStudentIstTime, reservationIntervals, validRequestWindow } from '@/lib/counselling/student-booking-time';

describe('student booking time', () => {
    it('keeps explicit ISO offsets, no server or device timezone assumption', () => {
        expect(parseExplicitBookingTime('2030-01-02T00:00:00+05:30').toISOString()).toBe('2030-01-01T18:30:00.000Z');
        expect(parseExplicitBookingTime('2030-01-01T18:30:00.000Z').toISOString()).toBe('2030-01-01T18:30:00.000Z');
        expect(parseStudentIstTime('2030-01-02T00:00').toISOString()).toBe('2030-01-01T18:30:00.000Z');
    });
    it.each(['2030-02-30T10:00:00Z', '2030-01-01', '2030-01-01T10:00', '2030-01-01T10:00+25:00', '2030-01-01T10:00+14:30', 'not a date'])('rejects invalid or ambiguous API time %s', value => {
        expect(parseExplicitBookingTime(value).getTime()).toBeNaN();
    });
    it('rejects rollover/explicit offset in IST wall time and too-short availability window', () => {
        expect(parseStudentIstTime('2030-02-30T10:00').getTime()).toBeNaN();
        expect(parseStudentIstTime('2030-01-02T10:00Z').getTime()).toBeNaN();
        expect(validRequestWindow({ startTime: '10:00', endTime: '10:20', isActive: true }, 30)).toBe(false);
        expect(validRequestWindow({ startTime: '10:00', endTime: '10:30', isActive: true }, 30)).toBe(true);
    });
    it('does not infer an unavailable reservation duration', () => {
        expect(reservationIntervals([{ scheduledAt: new Date('2030-01-01T10:00:00Z'), durationMinutes: 0 }])).toBeNull();
        expect(reservationIntervals([{ scheduledAt: new Date('2030-01-01T10:00:00Z'), durationMinutes: 45 }])).toEqual([
            { start: Date.parse('2030-01-01T10:00:00Z'), end: Date.parse('2030-01-01T10:45:00Z') },
        ]);
    });
});
