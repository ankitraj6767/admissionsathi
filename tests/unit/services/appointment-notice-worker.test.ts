import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { processNotificationQueue } from '@/services/notification.service';
import { env } from '@/lib/env';

vi.mock('@/services/newsletter.service', () => ({ processNewsletterConfirmations: vi.fn(async () => ({ processed: 0, sent: 0, failed: 0, cancelled: 0 })) }));

const mocks = vi.hoisted(() => ({
    due: vi.fn(), sent: vi.fn(), cancelled: vi.fn(), failed: vi.fn(), account: vi.fn(), current: vi.fn(),
    emailTemplate: vi.fn(), whatsappTemplate: vi.fn(), create: vi.fn(),
}));
vi.mock('@/db/repositories/system.repository', () => ({
    claimDueNotifications: mocks.due, markNotificationSent: mocks.sent,
    markNotificationCancelled: mocks.cancelled, markNotificationFailed: mocks.failed,
    findEmailTemplate: mocks.emailTemplate, findWhatsAppTemplate: mocks.whatsappTemplate, createNotification: mocks.create,
}));
vi.mock('@/db/repositories/user.repository', () => ({ findUserContact: mocks.account }));
vi.mock('@/db/repositories/appointment-notice.repository', () => ({ resolveCurrentAppointmentNotice: mocks.current }));

const row = {
    _id: 'a'.repeat(24), event: 'booking.confirmed', channel: 'email', audience: 'user',
    title: 'Old title', body: 'Old content', state: 'processing', attempts: 1,
    payload: { to: 'student@example.org', appointment: { bookingId: 'b'.repeat(24) } },
};
const current = { allowed: true, title: 'Current confirmation', body: 'Current session details', actionUrl: 'https://meet.google.com/abc-defg-hij?pwd=private', actionLabel: 'Join session' };
const initial = { EMAIL_PROVIDER: env.EMAIL_PROVIDER, RESEND_API_KEY: env.RESEND_API_KEY };
let fetchMock: ReturnType<typeof vi.fn<(url: string, request?: RequestInit) => Promise<Response>>>;
beforeEach(() => {
    vi.clearAllMocks();
    mocks.due.mockResolvedValue([row]);
    mocks.current.mockResolvedValue(current);
    Object.assign(env, { EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 'test-only' });
    fetchMock = vi.fn(async (_url: string, _request?: RequestInit) => new Response(JSON.stringify({ id: 'receipt-test' }), { status: 200 }));
    vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => { Object.assign(env, initial); vi.unstubAllGlobals(); });

describe('appointment notice worker', () => {
    it('sends fixed current copy only after live binding approval and records actual provider acceptance', async () => {
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 1, failed: 0, cancelled: 0 });
        expect(mocks.current).toHaveBeenCalledWith(row);
        expect(mocks.emailTemplate).not.toHaveBeenCalled();
        expect(fetchMock).toHaveBeenCalledTimes(1);
        const request = fetchMock.mock.calls[0][1] as RequestInit;
        expect(String(request.body)).toContain('Current confirmation');
        expect(String(request.body)).toContain('pwd=private');
        expect(String(request.body)).not.toContain('Old content');
        expect(mocks.sent).toHaveBeenCalledWith(row._id, 'receipt-test');
    });

    it('cancels stale, unbound legacy and phone-only WhatsApp confirmations without external send', async () => {
        mocks.current.mockResolvedValue({ allowed: false, reason: 'Stale appointment' });
        mocks.due.mockResolvedValue([row, { ...row, event: 'booking.reminder', payload: { to: 'student@example.org' } }, { ...row, channel: 'whatsapp' }]);
        expect(await processNotificationQueue()).toEqual({ processed: 3, sent: 0, failed: 0, cancelled: 3 });
        expect(fetchMock).not.toHaveBeenCalled();
        expect(mocks.sent).not.toHaveBeenCalled();
    });

    it('blocks changed account destination before current appointment check; allows consented in-app service alerts despite optional opt-out', async () => {
        const user = 'c'.repeat(24);
        mocks.due.mockResolvedValue([{ ...row, user }, { ...row, user, channel: 'in_app', payload: {} }]);
        mocks.account.mockResolvedValue({ email: 'different@example.org', notificationPreferences: { channels: [], marketing: false }, consent: { marketingOptIn: false } });
        mocks.current.mockResolvedValue({ allowed: true, title: 'Current', body: 'Current body', actionUrl: '/dashboard/bookings' });
        expect(await processNotificationQueue()).toEqual({ processed: 2, sent: 1, failed: 0, cancelled: 1 });
        expect(mocks.current).toHaveBeenCalledTimes(1);
        expect(mocks.sent).toHaveBeenCalledWith(row._id, undefined, { title: 'Current', body: 'Current body', actionUrl: '/dashboard/bookings' });
        expect(fetchMock).not.toHaveBeenCalled();
    });

    it('never reports missing acceptance or console simulation as sent and does not repeat ambiguous attempts', async () => {
        fetchMock.mockResolvedValueOnce(new Response('{}', { status: 200 }));
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 0, failed: 1, cancelled: 0 });
        expect(mocks.failed).toHaveBeenCalledWith(row._id, expect.stringContaining('acceptance not recorded'), false, undefined);
        expect(mocks.sent).not.toHaveBeenCalled();
        Object.assign(env, { EMAIL_PROVIDER: 'console' });
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 0, failed: 0, cancelled: 1 });
        expect(mocks.sent).not.toHaveBeenCalled();
    });
});
