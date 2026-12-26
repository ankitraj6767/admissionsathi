import { describe, expect, it } from 'vitest';
import { bookingActionRevision, bookingAllowsOwnerActionRevision } from '@/lib/counselling/booking-action-revision';

describe('booking owner revision', () => {
    const booking = { _id: 'booking', status: 'requested', updatedAt: new Date('2026-01-01') };
    it('distinguishes absent, null, changed time, confirmation and changed update timestamp', () => {
        const values = [booking, { ...booking, scheduledAt: null }, { ...booking, scheduledAt: new Date('2026-01-02') },
            { ...booking, status: 'confirmed', reservationRevision: 'assigned' }, { ...booking, updatedAt: new Date('2026-01-03') }];
        expect(new Set(values.map(bookingActionRevision)).size).toBe(values.length);
        expect(bookingActionRevision(booking)).toMatch(/^[a-f0-9]{64}$/);
    });
    it('only offers recovery for unreserved requested records or well-formed reserved date scopes', () => {
        expect(bookingAllowsOwnerActionRevision(booking)).toBe(true);
        expect(bookingAllowsOwnerActionRevision({ ...booking, scheduledAt: null })).toBe(true);
        expect(bookingAllowsOwnerActionRevision({ ...booking, reservationRevision: 'stale' })).toBe(false);
        expect(bookingAllowsOwnerActionRevision({ ...booking, status: 'confirmed' })).toBe(false);
        expect(bookingAllowsOwnerActionRevision({ ...booking, status: 'completed' })).toBe(false);
    });
});
