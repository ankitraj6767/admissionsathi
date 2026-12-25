import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ read: vi.fn(), update: vi.fn() }));
vi.mock('@/db/repositories/owner-notification-preferences.repository', () => ({
    readOwnerNotificationPreferences: mock.read, updateOwnerNotificationPreferences: mock.update,
}));
vi.mock('@/db/repositories/user.repository', () => ({ anonymiseUser: vi.fn() }));
vi.mock('@/db/repositories/owner-profile.repository', () => ({ readOwnerProfile: vi.fn(), updateOwnerProfile: vi.fn(), activeProfileState: vi.fn(), activeProfileCity: vi.fn() }));
vi.mock('@/services/account-export.service', () => ({ buildAccountExport: vi.fn() }));
vi.mock('@/services/closure-saved-cleanup.service', () => ({ cleanupClosureSavedItems: vi.fn() }));
import { saveNotificationPreferences } from '@/services/account.service';
import { notificationPreferenceRevision } from '@/lib/notification-owner-revision';

const owner = '507f1f77bcf86cd799439011';
const off = { channels: [] as ('email' | 'whatsapp' | 'sms' | 'in_app')[], examAlerts: false, admissionAlerts: false, savedCollegeUpdates: false, marketing: false };
const on = { ...off, channels: ['email' as const], examAlerts: true, marketing: true };
const current = { notificationPreferences: off, consent: { marketingOptIn: false } };

beforeEach(() => {
    vi.resetAllMocks();
    mock.read.mockResolvedValue(current);
    mock.update.mockResolvedValue(true);
});

describe('owner optional notification consent revision', () => {
    it('permits an explicit legacy opt-out but refuses a legacy stale re-enable', async () => {
        expect(await saveNotificationPreferences(owner, off)).toBe(notificationPreferenceRevision(current));
        expect(mock.update).toHaveBeenCalledOnce();
        mock.update.mockClear();
        await expect(saveNotificationPreferences(owner, on)).rejects.toThrow(/current confirmation/);
        expect(mock.update).not.toHaveBeenCalled();
    });

    it('accepts freshly confirmed optional permissions including marketing consent together', async () => {
        const data = { ...on, preferencesRevision: notificationPreferenceRevision(current) };
        expect(await saveNotificationPreferences(owner, data)).toBe(notificationPreferenceRevision({ notificationPreferences: on, consent: { marketingOptIn: true } }));
        expect(mock.update).toHaveBeenCalledExactlyOnceWith(owner, current, data);
    });

    it('cannot stale-tab re-enable a revoked topic or mark a closed account saved', async () => {
        const stale = notificationPreferenceRevision({ notificationPreferences: on, consent: { marketingOptIn: true } });
        await expect(saveNotificationPreferences(owner, { ...on, preferencesRevision: stale })).rejects.toThrow(/changed/);
        expect(mock.update).not.toHaveBeenCalled();
        mock.read.mockResolvedValueOnce(null);
        await expect(saveNotificationPreferences(owner, off)).rejects.toThrow(/unavailable/);
        expect(mock.update).not.toHaveBeenCalled();
        mock.update.mockResolvedValueOnce(false);
        await expect(saveNotificationPreferences(owner, { ...off, preferencesRevision: notificationPreferenceRevision(current) })).rejects.toThrow(/unavailable/);
    });
});
