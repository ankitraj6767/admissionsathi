import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { dispatchAppointmentConfirmation, processNotificationQueue } from '@/services/notification.service';
import { appointmentConfirmationClaimTarget, type AppointmentDispatchTicket } from '@/lib/counselling/appointment-notice';
import { env } from '@/lib/env';

const mocks = vi.hoisted(() => ({
    due: vi.fn(), claim: vi.fn(), sent: vi.fn(), cancelled: vi.fn(), failed: vi.fn(), account: vi.fn(), current: vi.fn(),
    emailTemplate: vi.fn(), whatsappTemplate: vi.fn(), newsletter: vi.fn(async () => ({ processed: 2, sent: 1, failed: 0, cancelled: 1 })),
}));
vi.mock('@/db/repositories/system.repository', () => ({
    claimDueNotifications: mocks.due, markNotificationSent: mocks.sent,
    markNotificationCancelled: mocks.cancelled, markNotificationFailed: mocks.failed,
    findEmailTemplate: mocks.emailTemplate, findWhatsAppTemplate: mocks.whatsappTemplate,
}));
vi.mock('@/db/repositories/user.repository', () => ({ findUserContact: mocks.account }));
vi.mock('@/db/repositories/appointment-notice.repository', () => ({ claimAppointmentConfirmationNotice: mocks.claim, resolveCurrentAppointmentNotice: mocks.current }));
vi.mock('@/services/newsletter.service', () => ({ processNewsletterConfirmations: mocks.newsletter }));

const ticket: AppointmentDispatchTicket = { bookingId: 'a'.repeat(24), revision: 'b'.repeat(32), status: 'confirmed', scheduledAt: '2090-01-01T05:00:00.000Z', digest: 'c'.repeat(64) };
const user = 'd'.repeat(24);
const targetRow = (channel: 'email' | 'in_app') => {
    const target = appointmentConfirmationClaimTarget(ticket, channel)!;
    return { ...target, _id: target._id, event: target.event, channel, audience: 'user', title: 'Old', body: 'Old', state: 'processing', attempts: 1,
        payload: { ...(channel === 'email' ? { to: 'student@example.org' } : {}) }, ...(channel === 'in_app' ? { user } : {}) };
};
const initial = { EMAIL_PROVIDER: env.EMAIL_PROVIDER, RESEND_API_KEY: env.RESEND_API_KEY };
let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
    vi.clearAllMocks();
    mocks.current.mockResolvedValue({ allowed: true, title: 'Current confirmation', body: 'Current details', actionUrl: '/dashboard/bookings' });
    mocks.account.mockResolvedValue({ email: 'student@example.org', notificationPreferences: { channels: [] }, consent: { marketingOptIn: false } });
    mocks.due.mockResolvedValue([]);
    mocks.claim.mockResolvedValueOnce(targetRow('in_app')).mockResolvedValueOnce(targetRow('email'));
    Object.assign(env, { EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 'test-only' });
    fetchMock = vi.fn(async () => new Response(JSON.stringify({ id: 'receipt-test' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { Object.assign(env, initial); vi.unstubAllGlobals(); });

describe('targeted post-commit confirmation worker', () => {
    it('claims just the two exact channels in order and never drains global or newsletter queue', async () => {
        expect(await dispatchAppointmentConfirmation(ticket)).toEqual({ processed: 2, sent: 2, failed: 0, cancelled: 0 });
        expect(mocks.claim.mock.calls).toEqual([[ticket, 'in_app', 4], [ticket, 'email', 4]]);
        expect(mocks.claim.mock.invocationCallOrder[1]).toBeGreaterThan(mocks.sent.mock.invocationCallOrder[0]);
        expect(mocks.due).not.toHaveBeenCalled();
        expect(mocks.newsletter).not.toHaveBeenCalled();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        expect(mocks.sent).toHaveBeenCalledWith(targetRow('email')._id, 'receipt-test');
    });

    it('does nothing on a concurrent cron claim and never attempts a duplicate send', async () => {
        mocks.claim.mockReset().mockResolvedValue(null);
        expect(await dispatchAppointmentConfirmation(ticket)).toEqual({ processed: 0, sent: 0, failed: 0, cancelled: 0 });
        expect(mocks.current).not.toHaveBeenCalled();
        expect(fetchMock).not.toHaveBeenCalled();
        expect(mocks.sent).not.toHaveBeenCalled();
    });

    it('rejects stale or revoked current binding with the same worker rules', async () => {
        mocks.current.mockResolvedValue({ allowed: false, reason: 'No longer current' });
        expect(await dispatchAppointmentConfirmation(ticket)).toEqual({ processed: 2, sent: 0, failed: 0, cancelled: 2 });
        expect(mocks.cancelled).toHaveBeenCalledTimes(2);
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('parks an ambiguous email attempt and never routes an unrelated claimed row', async () => {
        fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }));
        expect(await dispatchAppointmentConfirmation(ticket)).toEqual({ processed: 2, sent: 1, failed: 1, cancelled: 0 });
        expect(mocks.failed).toHaveBeenCalledWith(targetRow('email')._id, expect.stringContaining('acceptance not recorded'), false, undefined);
        mocks.claim.mockReset().mockResolvedValueOnce({ ...targetRow('in_app'), event: 'marketing.update' });
        await expect(dispatchAppointmentConfirmation(ticket)).rejects.toThrow('does not match');
        expect(fetchMock).toHaveBeenCalledTimes(1);
    });

    it('preserves global cron newsletter processing independently', async () => {
        expect(await processNotificationQueue()).toEqual({ processed: 2, sent: 1, failed: 0, cancelled: 1 });
        expect(mocks.due).toHaveBeenCalledWith(25, 4);
        expect(mocks.newsletter).toHaveBeenCalledTimes(1);
        expect(mocks.claim).not.toHaveBeenCalled();
    });
});
