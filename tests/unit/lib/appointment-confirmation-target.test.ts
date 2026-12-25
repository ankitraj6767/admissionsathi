import { describe, expect, it } from 'vitest';
import { appointmentConfirmationClaimTarget, appointmentConfirmationTicket, appointmentNoticeKey, type AppointmentBinding } from '@/lib/counselling/appointment-notice';

const binding: AppointmentBinding = {
    bookingId: 'a'.repeat(24), revision: 'b'.repeat(32), status: 'confirmed', scheduledAt: '2090-01-01T05:00:00.000Z',
    counsellorId: 'c'.repeat(24), durationMinutes: 30, mode: 'Video Call', digest: 'd'.repeat(64),
};

describe('post-commit appointment target', () => {
    it('binds exact immutable confirmation ID, channel, status, date and digest, not reminders', () => {
        const ticket = appointmentConfirmationTicket(binding);
        expect(ticket).toEqual({ bookingId: binding.bookingId, revision: binding.revision, status: binding.status, scheduledAt: binding.scheduledAt, digest: binding.digest });
        const email = appointmentConfirmationClaimTarget(ticket, 'email');
        expect(email).toMatchObject({
            _id: expect.stringMatching(/^[a-f0-9]{24}$/), dedupeKey: appointmentNoticeKey(binding, 'booking.confirmed', 'email'),
            event: 'booking.confirmed', channel: 'email',
            'payload.appointment.bookingId': binding.bookingId, 'payload.appointment.revision': binding.revision,
            'payload.appointment.status': binding.status, 'payload.appointment.scheduledAt': binding.scheduledAt, 'payload.appointment.digest': binding.digest,
        });
        expect(appointmentConfirmationClaimTarget(ticket, 'in_app')?._id).not.toBe(email?._id);
        const rescheduled = appointmentConfirmationClaimTarget({ ...ticket, status: 'rescheduled' }, 'email');
        expect(rescheduled?.event).toBe('booking.rescheduled');
        expect(rescheduled?._id).not.toBe(email?._id);
        expect(appointmentConfirmationClaimTarget({ ...ticket, revision: 'e'.repeat(32) }, 'email')?._id).not.toBe(email?._id);
        expect(JSON.stringify(email)).not.toContain('booking.reminder');
    });

    it('rejects malformed tickets before a repository can claim anything', () => {
        const ticket = appointmentConfirmationTicket(binding);
        for (const invalid of [
            { ...ticket, bookingId: 'not-object-id' }, { ...ticket, revision: 'old' }, { ...ticket, scheduledAt: 'not-a-date' },
            { ...ticket, digest: 'bad' }, { ...ticket, scheduledAt: '2090-01-01' },
        ]) expect(appointmentConfirmationClaimTarget(invalid, 'email')).toBeNull();
    });
});
