import type { Connection } from 'mongoose';
import { describe, expect, it, vi } from 'vitest';
import { claimAppointmentConfirmationNoticeOnConnection } from '@/db/repositories/appointment-notice.repository';
import { appointmentConfirmationClaimTarget, type AppointmentDispatchTicket } from '@/lib/counselling/appointment-notice';

const ticket: AppointmentDispatchTicket = {
    bookingId: 'a'.repeat(24), revision: 'b'.repeat(32), status: 'rescheduled',
    scheduledAt: '2090-01-01T05:00:00.000Z', digest: 'c'.repeat(64),
};

describe('atomic exact confirmation claim', () => {
    it('issues one findOneAndUpdate restricted to the committed target and queued state', async () => {
        const exec = vi.fn(async () => null);
        const lean = vi.fn(() => ({ exec }));
        const maxTimeMS = vi.fn(() => ({ lean }));
        const findOneAndUpdate = vi.fn((_filter: unknown, _update: unknown, _opts: unknown) => ({ maxTimeMS }));
        const model = vi.fn(() => ({ findOneAndUpdate }));
        const connection = { model } as unknown as Connection;
        await expect(claimAppointmentConfirmationNoticeOnConnection(connection, ticket, 'email')).resolves.toBeNull();
        const target = appointmentConfirmationClaimTarget(ticket, 'email')!;
        const filter = findOneAndUpdate.mock.calls[0][0] as Record<string, unknown>;
        expect(String(filter._id)).toBe(target._id);
        expect(filter).toMatchObject({
            dedupeKey: target.dedupeKey, event: 'booking.rescheduled', channel: 'email', audience: 'user',
            'payload.appointment.bookingId': ticket.bookingId, 'payload.appointment.revision': ticket.revision,
            'payload.appointment.status': ticket.status, 'payload.appointment.scheduledAt': ticket.scheduledAt,
            'payload.appointment.digest': ticket.digest,
            state: 'queued', scheduledFor: { $lte: expect.any(Date) }, attempts: { $lt: 4 },
        });
        expect(findOneAndUpdate.mock.calls[0][1]).toEqual({ $set: { state: 'processing' }, $inc: { attempts: 1 } });
        expect(findOneAndUpdate.mock.calls[0][2]).toEqual({ new: true });
        expect(findOneAndUpdate).toHaveBeenCalledTimes(1);
        expect(maxTimeMS).toHaveBeenCalledWith(4000);
        expect(model).toHaveBeenCalledWith('Notification');
    });
    it('rejects malformed tickets and invalid attempts before any collection claim', async () => {
        const model = vi.fn();
        const connection = { model } as unknown as Connection;
        await expect(claimAppointmentConfirmationNoticeOnConnection(connection, { ...ticket, status: 'cancelled' as never }, 'email')).resolves.toBeNull();
        await expect(claimAppointmentConfirmationNoticeOnConnection(connection, ticket, 'in_app', 100)).resolves.toBeNull();
        expect(model).not.toHaveBeenCalled();
    });
});
