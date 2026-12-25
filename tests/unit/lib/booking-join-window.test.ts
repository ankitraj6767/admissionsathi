import { describe, expect, it } from 'vitest';
import { groupDashboardBookings, isUpcomingBooking, isWithinConfirmedBookingWindow } from '@/lib/dashboard-presentation';

const start = Date.parse('2030-01-01T10:00:00Z');
const schedule = { status: 'confirmed', scheduledAt: new Date(start), durationMinutes: 30 };

describe('recorded confirmed session window', () => {
    it('starts inclusively and ends exclusively; never opens ongoing cancel/reschedule', () => {
        expect(isUpcomingBooking(schedule, start - 1)).toBe(true);
        expect(isWithinConfirmedBookingWindow(schedule, start - 1)).toBe(false);
        expect(isWithinConfirmedBookingWindow(schedule, start)).toBe(true);
        expect(isWithinConfirmedBookingWindow(schedule, start + 29 * 60_000)).toBe(true);
        expect(isUpcomingBooking(schedule, start)).toBe(false);
        expect(isWithinConfirmedBookingWindow(schedule, start + 30 * 60_000)).toBe(false);
    });

    it.each(['requested', 'cancelled', 'completed', 'no_show', 'unknown'])('does not treat %s as a current confirmed window', status => {
        expect(isWithinConfirmedBookingWindow({ ...schedule, status }, start)).toBe(false);
    });

    it.each([undefined, null, 0, 4, 241, 30.5, Infinity])('does not invent duration %j', durationMinutes => {
        expect(isWithinConfirmedBookingWindow({ ...schedule, durationMinutes }, start)).toBe(false);
    });

    it('separates current, upcoming, unscheduled and historical records without duplication', () => {
        const current = { ...schedule, status: 'rescheduled', id: 'current' };
        const future = { ...schedule, scheduledAt: new Date(start + 60_000), id: 'future' };
        const past = { ...schedule, scheduledAt: new Date(start - 60 * 60_000), id: 'past' };
        const unknown = { ...schedule, scheduledAt: null, id: 'unknown' };
        const requested = { ...schedule, status: 'requested', id: 'request' };
        const result = groupDashboardBookings([current, future, past, unknown, requested], start);
        expect(result.scheduledNow).toEqual([current]);
        expect(result.upcoming).toEqual([future]);
        expect(result.unscheduled).toEqual([unknown]);
        expect(result.history).toEqual([past, requested]);
    });
});
