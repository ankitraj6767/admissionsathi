import { describe, expect, it } from 'vitest';
import { User } from '@/db/models/user.model';
import { findUserContact, updateUserPhone } from '@/db/repositories/user.repository';
import { saveNotificationPreferences } from '@/services/account.service';

describe('stored contact preferences', () => {
    it('stores opt-out in both preference and marketing consent fields while preserving existing terms', async () => {
        const accepted = new Date();
        const user = await User.create({ email: 'optout@example.invalid', name: 'Student', consent: { termsAcceptedAt: accepted, marketingOptIn: true } });
        await saveNotificationPreferences(String(user._id), { channels: [], examAlerts: false, admissionAlerts: false, savedCollegeUpdates: false, marketing: false });
        const saved = await User.findById(user._id).lean();
        expect(saved?.notificationPreferences.marketing).toBe(false);
        expect(saved?.notificationPreferences.channels).toEqual([]);
        expect(saved?.consent.marketingOptIn).toBe(false);
        expect(saved?.consent.termsAcceptedAt?.getTime()).toBe(accepted.getTime());
    });

    it('clears verification only if profile phone changes and excludes inactive contacts', async () => {
        const user = await User.create({ email: 'phone@example.invalid', name: 'Student', phone: '9999999999', phoneVerified: new Date() });
        await updateUserPhone(String(user._id), '9999999999');
        expect((await findUserContact(user._id))?.phoneVerified).toBeInstanceOf(Date);
        await updateUserPhone(String(user._id), '9888888888');
        expect((await findUserContact(user._id))?.phoneVerified).toBeNull();
        await updateUserPhone(String(user._id), '');
        expect((await findUserContact(user._id))?.phone).toBeUndefined();
        await User.updateOne({ _id: user._id }, { $set: { status: 'suspended' } }).exec();
        expect(await findUserContact(user._id)).toBeNull();
    });
});
