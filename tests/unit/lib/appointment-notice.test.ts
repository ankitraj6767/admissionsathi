import { describe, expect, it } from 'vitest';
import { appointmentBinding, appointmentQueuedNoticeFilter, buildAppointmentNoticeRows, currentAppointmentDecision, newReservationRevision, type AppointmentBooking, type AppointmentLead } from '@/lib/counselling/appointment-notice';

const now = new Date('2026-12-25T09:00:00Z');
const revision = 'a'.repeat(32);
const booking: AppointmentBooking = {
    _id: 'a'.repeat(24), lead: 'b'.repeat(24), counsellor: 'c'.repeat(24), user: 'd'.repeat(24), reference: 'BK-1',
    source: 'website', idempotencyKey: 'req-token', studentName: 'Student', email: 'student@example.org', phone: '9876543210',
    status: 'confirmed', scheduledAt: new Date('2026-12-26T10:00:00Z'), durationMinutes: 30,
    mode: 'Video Call', timezone: 'Asia/Kolkata', reservationRevision: revision, meetingLink: 'https://meet.google.com/abc-defg-hij?pwd=private-passcode',
};
const lead: AppointmentLead = {
    _id: booking.lead, user: booking.user, source: 'counselling_page', idempotencyKey: 'req-token-lead',
    phone: booking.phone, email: booking.email, consent: { given: true, givenAt: new Date('2026-12-24'), textVersion: 'v1' },
};

describe('revision-bound appointment intent', () => {
    it('produces one confirmation and reminder per eligible email/account, using deterministic IDs and no passcode', () => {
        const rows = buildAppointmentNoticeRows(booking, lead, now);
        expect(rows.map(row => [row.event, row.channel])).toEqual([
            ['booking.confirmed', 'email'], ['booking.confirmed', 'in_app'], ['booking.reminder', 'email'], ['booking.reminder', 'in_app'],
        ]);
        expect(rows[2].scheduledFor).toEqual(new Date('2026-12-25T10:00:00Z'));
        expect(new Set(rows.map(row => row._id)).size).toBe(4);
        expect(buildAppointmentNoticeRows(booking, lead, now)).toEqual(rows);
        expect(rows.every(row => row.dedupeKey.includes(revision))).toBe(true);
        expect(JSON.stringify(rows)).not.toContain('private-passcode');
        expect(JSON.stringify(rows)).not.toContain('meet.google.com');
        expect(newReservationRevision()).toMatch(/^[a-f0-9]{32}$/);
        expect(newReservationRevision()).not.toBe(newReservationRevision());
    });

    it('requires recorded original consent and leaves manual/phone-only guests without external email', () => {
        for (const mismatch of [null, { ...lead, consent: { ...lead.consent, given: false } }, { ...lead, idempotencyKey: 'another' }, { ...lead, email: 'other@example.org' }, { ...lead, user: undefined }]) {
            expect(buildAppointmentNoticeRows(booking, mismatch, now)).toEqual([]);
        }
        expect(buildAppointmentNoticeRows({ ...booking, source: 'admin_manual' }, lead, now)).toEqual([]);
        expect(buildAppointmentNoticeRows({ ...booking, user: undefined, email: undefined }, { ...lead, user: undefined, email: undefined }, now)).toEqual([]);
        const near = { ...booking, scheduledAt: new Date('2026-12-25T09:30:00Z'), status: 'rescheduled' };
        expect(buildAppointmentNoticeRows(near, lead, now).map(row => row.event)).toEqual(['booking.rescheduled', 'booking.rescheduled']);
    });

    it('checks exact revision, slot, linked consent, identity, dedupe key and recipient on delivery', () => {
        const [row] = buildAppointmentNoticeRows(booking, lead, now);
        expect(currentAppointmentDecision(row, booking, lead, now)).toMatchObject({ allowed: true, actionUrl: '/dashboard/bookings' });
        for (const changed of [
            { ...booking, reservationRevision: 'f'.repeat(32) }, { ...booking, status: 'requested' }, { ...booking, status: 'cancelled' },
            { ...booking, scheduledAt: new Date('2026-12-27') }, { ...booking, durationMinutes: 60 }, { ...booking, mode: 'Phone Call' },
            { ...booking, meetingLink: 'https://meet.google.com/xyz-xxxx-yyy' }, { ...booking, email: 'other@example.org' },
            { ...booking, counsellor: 'f'.repeat(24) }, { ...booking, user: undefined },
        ]) expect(currentAppointmentDecision(row, changed, lead, now).allowed).toBe(false);
        expect(currentAppointmentDecision(row, booking, { ...lead, consent: { given: false } }, now).allowed).toBe(false);
        expect(currentAppointmentDecision({ ...row, payload: { to: row.payload.to } }, booking, lead, now).allowed).toBe(false);
        expect(currentAppointmentDecision({ ...row, _id: 'f'.repeat(24) }, booking, lead, now).allowed).toBe(false);
        expect(currentAppointmentDecision({ ...row, channel: 'whatsapp' }, booking, lead, now).allowed).toBe(false);
        expect(currentAppointmentDecision(row, booking, lead, new Date('2026-12-27')).allowed).toBe(false);
    });

    it('resolves the safe join link only for the consented guest email at dispatch', () => {
        const guest = { ...booking, user: undefined };
        const request = { ...lead, user: undefined };
        const rows = buildAppointmentNoticeRows(guest, request, now);
        expect(rows).toHaveLength(2);
        expect(JSON.stringify(rows)).not.toContain('private-passcode');
        expect(currentAppointmentDecision(rows[0], guest, request, now)).toMatchObject({ allowed: true, actionUrl: guest.meetingLink });
        expect(appointmentBinding({ ...booking, meetingLink: 'https://example.org/meeting' })).toBeNull();
    });

    it('cancels only exact old revision keys; a concurrent reconfirmation stays untouched', () => {
        const filter = appointmentQueuedNoticeFilter(String(booking._id), revision);
        const oldKeys = JSON.stringify(filter);
        expect(oldKeys).toContain(revision);
        expect(oldKeys).toContain('booking-reminder-');
        expect(oldKeys).not.toContain('f'.repeat(32));
        expect(JSON.stringify(appointmentQueuedNoticeFilter(String(booking._id)))).not.toContain('appointment-v1');
    });
});
