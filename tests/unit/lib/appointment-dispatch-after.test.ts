import { beforeEach, describe, expect, it, vi } from 'vitest';
import { scheduleAppointmentConfirmationDispatch } from '@/lib/counselling/appointment-dispatch-after';
import type { AppointmentDispatchTicket } from '@/lib/counselling/appointment-notice';

const mocks = vi.hoisted(() => ({ after: vi.fn((_fn: () => Promise<void>) => undefined), dispatch: vi.fn(async () => undefined), warn: vi.fn() }));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('@/services/notification.service', () => ({ dispatchAppointmentConfirmation: mocks.dispatch }));
vi.mock('@/lib/logger', () => ({ logger: { warn: mocks.warn } }));
const ticket: AppointmentDispatchTicket = { bookingId: 'a'.repeat(24), revision: 'b'.repeat(32), status: 'confirmed', scheduledAt: '2090-01-01T05:00:00.000Z', digest: 'c'.repeat(64) };

describe('post-commit dispatch scheduling', () => {
    beforeEach(() => vi.clearAllMocks());
    it('registers only a valid committed ticket and does not dispatch synchronously', async () => {
        scheduleAppointmentConfirmationDispatch();
        expect(mocks.after).not.toHaveBeenCalled();
        scheduleAppointmentConfirmationDispatch(ticket);
        expect(mocks.after).toHaveBeenCalledTimes(1);
        expect(mocks.dispatch).not.toHaveBeenCalled();
        await mocks.after.mock.calls[0][0]();
        expect(mocks.dispatch).toHaveBeenCalledWith(ticket);
    });
    it('does not turn a committed mutation into failure when after context or worker is unavailable', async () => {
        mocks.after.mockImplementationOnce(() => { throw new Error('Missing request context'); });
        expect(() => scheduleAppointmentConfirmationDispatch(ticket)).not.toThrow();
        expect(mocks.warn).toHaveBeenCalledWith('booking.confirmation_after_unavailable');
        mocks.dispatch.mockRejectedValueOnce(new Error('Worker unavailable'));
        scheduleAppointmentConfirmationDispatch(ticket);
        await expect(mocks.after.mock.calls[1][0]()).resolves.toBeUndefined();
        expect(mocks.warn).toHaveBeenCalledWith('booking.confirmation_after_failed');
    });
});
