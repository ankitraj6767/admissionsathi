import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ find: vi.fn(), update: vi.fn(), max: vi.fn(), lean: vi.fn(), exec: vi.fn(), connect: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/user.model', () => ({ User: { findOne: mock.find, updateOne: mock.update }, VerificationToken: {} }));
import { readOwnerNotificationPreferences, updateOwnerNotificationPreferences } from '@/db/repositories/owner-notification-preferences.repository';
import { findUserContact } from '@/db/repositories/user.repository';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';

const id = '507f1f77bcf86cd799439011';
const current = { notificationPreferences: { channels: ['email'], examAlerts: true, marketing: true }, consent: { marketingOptIn: false } };
const next = { channels: [], examAlerts: false, admissionAlerts: false, savedCollegeUpdates: false, marketing: false };
const filter = { _id: id, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() };

beforeEach(() => {
    vi.resetAllMocks();
    mock.find.mockReturnValue({ maxTimeMS: mock.max });
    mock.max.mockReturnValue({ lean: mock.lean });
    mock.lean.mockReturnValue({ exec: mock.exec });
    mock.update.mockReturnValue({ exec: mock.exec });
    mock.exec.mockResolvedValue(current);
});

describe('current owner preference and contact reads', () => {
    it('strictly projects optional preferences on the actual active, nonclosed owner', async () => {
        expect(await readOwnerNotificationPreferences(id)).toEqual(current);
        expect(mock.find).toHaveBeenCalledExactlyOnceWith(filter, {
            _id: 0, 'notificationPreferences.channels': 1, 'notificationPreferences.examAlerts': 1,
            'notificationPreferences.admissionAlerts': 1, 'notificationPreferences.savedCollegeUpdates': 1,
            'notificationPreferences.marketing': 1, 'consent.marketingOptIn': 1,
        });
    });

    it('uses exact current preference CAS and matched result, never rewriting terms or storing revision', async () => {
        mock.exec.mockResolvedValue({ matchedCount: 0 });
        expect(await updateOwnerNotificationPreferences(id, current, { ...next, preferencesRevision: 'a'.repeat(64) })).toBe(false);
        expect(mock.update).toHaveBeenCalledExactlyOnceWith({
            ...filter, 'notificationPreferences.channels': ['email'], 'notificationPreferences.examAlerts': true,
            'notificationPreferences.admissionAlerts': null, 'notificationPreferences.savedCollegeUpdates': null,
            'notificationPreferences.marketing': true, 'consent.marketingOptIn': false,
        }, { $set: {
            'notificationPreferences.channels': [], 'notificationPreferences.examAlerts': false,
            'notificationPreferences.admissionAlerts': false, 'notificationPreferences.savedCollegeUpdates': false,
            'notificationPreferences.marketing': false, 'consent.marketingOptIn': false,
        } }, { runValidators: true });
    });

    it('contact dispatch verifies exact nonclosed owner, treats absence as null and failure as retryable', async () => {
        mock.exec.mockResolvedValueOnce(null);
        expect(await findUserContact(id)).toBeNull();
        expect(mock.find).toHaveBeenCalledExactlyOnceWith(filter, {
            _id: 0, email: 1, emailVerified: 1, phone: 1, phoneVerified: 1, notificationPreferences: 1, 'consent.marketingOptIn': 1,
        });
        mock.exec.mockRejectedValueOnce(new Error('private contact contents'));
        await expect(findUserContact(id)).rejects.toThrow('Current account contact could not be read.');
    });
});
