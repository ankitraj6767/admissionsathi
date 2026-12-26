import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NotificationDoc } from '@/db/models/system.model';
const m = vi.hoisted(() => ({ due: vi.fn(), sent: vi.fn(), cancel: vi.fn(), fail: vi.fn(), current: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({
    claimDueNotifications: m.due, markNotificationSent: m.sent, markNotificationCancelled: m.cancel, markNotificationFailed: m.fail,
}));
vi.mock('@/db/repositories/lead-follow-up-delivery.repository', () => ({ isCurrentLeadFollowUpReminder: m.current }));
vi.mock('@/db/repositories/user.repository', () => ({ findUserContact: vi.fn() }));
vi.mock('@/services/newsletter.service', () => ({ processNewsletterConfirmations: async () => ({ processed: 0, sent: 0, failed: 0, cancelled: 0 }) }));
vi.mock('@/services/mailbox-verification.service', () => ({ processMailboxVerificationDeliveries: async () => ({ processed: 0, sent: 0, failed: 0, cancelled: 0 }) }));
vi.mock('@/services/password-recovery.service', () => ({ processPasswordResetDeliveries: async () => ({ processed: 0, sent: 0, failed: 0, cancelled: 0 }) }));
import { processNotificationQueue } from '@/services/notification.service';

const _id = new Types.ObjectId();
const row = { _id, event: 'lead.follow_up_reminder', audience: 'staff', channel: 'in_app', title: 'Follow-up', body: 'Review current lead', state: 'processing', attempts: 1, createdAt: new Date(), updatedAt: new Date() } satisfies NotificationDoc;
beforeEach(() => { vi.resetAllMocks(); m.due.mockResolvedValue([row]); m.current.mockResolvedValue(true); });
describe('claimed staff follow-up visibility guard', () => {
    it('marks allowed current staff reminders visible and cancels obsolete claimed rows without any send', async () => {
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 1, failed: 0, cancelled: 0 });
        expect(m.sent).toHaveBeenCalledExactlyOnceWith(_id);
        m.sent.mockClear(); m.current.mockResolvedValueOnce(false);
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 0, failed: 0, cancelled: 1 });
        expect(m.cancel).toHaveBeenCalledExactlyOnceWith(_id, 'Lead follow-up is no longer current.');
        expect(m.sent).not.toHaveBeenCalled();
    });
    it('retries on a current-state read failure and does not affect other staff events', async () => {
        m.current.mockRejectedValueOnce(new Error('Current lead follow-up could not be verified.'));
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 0, failed: 1, cancelled: 0 });
        expect(m.fail).toHaveBeenCalledExactlyOnceWith(_id, 'Current lead follow-up could not be verified.', true, expect.any(Date));
        expect(m.cancel).not.toHaveBeenCalled();
        m.due.mockResolvedValueOnce([{ ...row, event: 'lead.assigned' }]);
        expect(await processNotificationQueue()).toEqual({ processed: 1, sent: 1, failed: 0, cancelled: 0 });
        expect(m.current).toHaveBeenCalledTimes(1);
    });
});
