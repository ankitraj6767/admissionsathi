import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Types } from 'mongoose';
import { notificationDeliveryDecision, type DeliveryAccount } from '@/lib/notification-preference-policy';
import type { NotificationDoc } from '@/db/models/system.model';
import { renderEmailHtml } from '@/emails/layout';
import { notificationPreferencesSchema, signUpSchema } from '@/schemas/auth.schema';

vi.mock('@/services/newsletter.service', () => ({ processNewsletterConfirmations: vi.fn(async () => ({ processed: 0, sent: 0, failed: 0, cancelled: 0 })) }));

const mocks = vi.hoisted(() => ({
    due: vi.fn(), contact: vi.fn(), sent: vi.fn(), cancelled: vi.fn(), failed: vi.fn(),
    emailTemplate: vi.fn(), whatsappTemplate: vi.fn(), createNotification: vi.fn(),
}));
vi.mock('@/db/repositories/system.repository', () => ({
    claimDueNotifications: mocks.due, markNotificationSent: mocks.sent,
    markNotificationCancelled: mocks.cancelled, markNotificationFailed: mocks.failed,
    findEmailTemplate: mocks.emailTemplate, findWhatsAppTemplate: mocks.whatsappTemplate,
    createNotification: mocks.createNotification,
}));
vi.mock('@/db/repositories/user.repository', () => ({ findUserContact: mocks.contact }));
import { processNotificationQueue } from '@/services/notification.service';

const id = new Types.ObjectId();
const base = { _id: id, user: id, audience: 'user', event: 'marketing.update', channel: 'email', title: 'title', body: 'body', payload: {}, attempts: 1, state: 'processing', createdAt: new Date(), updatedAt: new Date() } satisfies NotificationDoc;
const prefs = { channels: ['email', 'in_app'], examAlerts: true, admissionAlerts: true, savedCollegeUpdates: true, marketing: true };
const account: DeliveryAccount = { email: 'student@example.com', emailVerified: new Date(), phone: '9999999999', phoneVerified: null, notificationPreferences: prefs, consent: { dataProcessing: true, marketingOptIn: true } };

describe('explicit notification settings', () => {
    it('rejects string booleans, missing switches and missing channels', () => {
        expect(notificationPreferencesSchema.safeParse({ ...prefs, marketing: 'false' }).success).toBe(false);
        expect(notificationPreferencesSchema.safeParse({ channels: [] }).success).toBe(false);
        expect(notificationPreferencesSchema.safeParse({ ...prefs, channels: undefined }).success).toBe(false);
        expect(notificationPreferencesSchema.parse({ ...prefs, channels: [], marketing: false }).channels).toEqual([]);
    });
    it('rejects false-like strings for account consent', () => {
        const signup = { name: 'Student', email: 'student@example.com', password: 'Password123', confirmPassword: 'Password123', acceptTerms: true, marketingOptIn: false };
        expect(signUpSchema.safeParse(signup).success).toBe(true);
        expect(signUpSchema.safeParse({ ...signup, acceptTerms: 'false' }).success).toBe(false);
        expect(signUpSchema.safeParse({ ...signup, marketingOptIn: 'false' }).success).toBe(false);
    });
    it('points email preference links to working account profile', () => {
        expect(renderEmailHtml({ title: 'Update', body: 'Body', showPreferencesLink: true })).toContain('/dashboard/profile');
        expect(renderEmailHtml({ title: 'Update', body: 'Body', showPreferencesLink: true })).not.toContain('/dashboard/notifications');
    });
});

describe('notification dispatch policy', () => {
    it('requires both marketing permission fields, a live account and selected channel', () => {
        expect(notificationDeliveryDecision(base, account)).toEqual({ allowed: true, to: account.email });
        for (const value of [
            null,
            { ...account, consent: { ...account.consent, marketingOptIn: false } },
            { ...account, notificationPreferences: { ...prefs, marketing: false } },
            { ...account, notificationPreferences: { ...prefs, channels: [] } },
            { ...account, emailVerified: null },
        ]) expect(notificationDeliveryDecision(base, value).allowed).toBe(false);
    });
    it('denies unknown, guest, broadcast, mismatched destinations and unverified phones', () => {
        for (const row of [
            { ...base, event: 'marketing.freeform' },
            { ...base, user: undefined, audience: 'broadcast' as const, payload: { to: account.email } },
            { ...base, audience: 'broadcast' as const },
            { ...base, payload: { to: 'other@example.com' } },
            { ...base, channel: 'whatsapp' },
        ]) expect(notificationDeliveryDecision(row, account).allowed).toBe(false);
    });
    it('checks specific alert switch rather than marketing consent for non-promotional updates', () => {
        const exam = { ...base, event: 'exam.alert', channel: 'in_app' };
        expect(notificationDeliveryDecision(exam, { ...account, consent: { ...account.consent, marketingOptIn: false } }).allowed).toBe(true);
        expect(notificationDeliveryDecision(exam, { ...account, notificationPreferences: { ...prefs, examAlerts: false } }).allowed).toBe(false);
    });
    it('preserves explicit guest requested-service notices and account security receipts despite opt-out', () => {
        expect(notificationDeliveryDecision({ ...base, user: undefined, audience: 'broadcast', event: 'booking.cancelled', channel: 'whatsapp', payload: { to: '9999999999' } }, null)).toEqual({ allowed: true, to: '9999999999' });
        expect(notificationDeliveryDecision({ ...base, event: 'account.welcome' }, { ...account, notificationPreferences: { ...prefs, channels: [] } })).toEqual({ allowed: true, to: account.email });
        expect(notificationDeliveryDecision({ ...base, event: 'account.welcome', payload: { to: 'other@example.com' } }, account).allowed).toBe(false);
    });
    it('preserves only known internal staff notices and no user audience leakage', () => {
        expect(notificationDeliveryDecision({ ...base, user: undefined, audience: 'staff', event: 'lead.assigned', channel: 'in_app' }, null)).toEqual({ allowed: true });
        expect(notificationDeliveryDecision({ ...base, audience: 'staff', event: 'lead.assigned', channel: 'in_app' }, account).allowed).toBe(false);
    });
});

describe('worker checks current preferences at delivery', () => {
    beforeEach(() => {
        vi.resetAllMocks();
        mocks.emailTemplate.mockResolvedValue(null);
        mocks.whatsappTemplate.mockResolvedValue(null);
    });
    it('cancels queued optional work after revocation instead of retrying or reconciling as sent', async () => {
        mocks.due.mockResolvedValue([base, { ...base, channel: 'in_app' }]);
        mocks.contact.mockResolvedValue({ ...account, notificationPreferences: { ...prefs, marketing: false } });
        expect(await processNotificationQueue()).toEqual({ processed: 2, sent: 0, failed: 0, cancelled: 2 });
        expect(mocks.contact).toHaveBeenCalledTimes(2);
        expect(mocks.cancelled).toHaveBeenCalledTimes(2);
        expect(mocks.sent).not.toHaveBeenCalled();
        expect(mocks.failed).not.toHaveBeenCalled();
    });
    it('publishes allowed in-app updates and counts console-only external simulation as cancelled', async () => {
        mocks.due.mockResolvedValue([base, { ...base, channel: 'in_app' }]);
        mocks.contact.mockResolvedValue(account);
        expect(await processNotificationQueue()).toEqual({ processed: 2, sent: 1, failed: 0, cancelled: 1 });
        expect(mocks.sent).toHaveBeenCalledTimes(1);
        expect(mocks.cancelled).toHaveBeenCalledWith(id, expect.stringContaining('Console simulation'));
    });
    it('retries a failed current contact read before dispatch instead of cancelling it as inactive', async () => {
        mocks.due.mockResolvedValue([{ ...base, channel: 'in_app' }]);
        mocks.contact.mockRejectedValueOnce(new Error('Current account contact could not be read.'));
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 0, failed: 1, cancelled: 0 });
        expect(mocks.failed).toHaveBeenCalledExactlyOnceWith(id, expect.stringContaining('Current account contact'), true, expect.any(Date));
        expect(mocks.cancelled).not.toHaveBeenCalled();
        expect(mocks.sent).not.toHaveBeenCalled();
    });
    it('fails closed for malformed legacy events or deleted accounts', async () => {
        mocks.due.mockResolvedValue([base, { ...base, user: undefined, event: 'unknown', audience: 'broadcast', payload: { to: account.email } }]);
        mocks.contact.mockResolvedValue(null);
        expect(await processNotificationQueue()).toEqual({ processed: 2, sent: 0, failed: 0, cancelled: 2 });
        expect(mocks.cancelled).toHaveBeenCalledTimes(2);
        expect(mocks.sent).not.toHaveBeenCalled();
    });
});
