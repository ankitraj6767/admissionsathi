import { describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ connect: vi.fn(), update: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mocks.connect }));
vi.mock('@/db/models/system.model', () => ({ Notification: { updateMany: mocks.update } }));
import { cancelQueuedLeadFollowUpReminders } from '@/db/repositories/lead-follow-up-reminder.repository';
const id = '507f1f77bcf86cd799439011';
const prior = new Date('2026-12-25T18:35:00Z');
describe('old staff reminder cancellation', () => {
    it('only targets queued in-app staff events for exact lead and prior date', async () => {
        mocks.update.mockReturnValue({ exec: vi.fn().mockResolvedValue(undefined) });
        await cancelQueuedLeadFollowUpReminders(id, prior);
        expect(mocks.update).toHaveBeenCalledWith({
            event: 'lead.follow_up_reminder', audience: 'staff', channel: 'in_app', state: 'queued',
            actionUrl: '/admin/leads/' + id,
            $or: [{ dedupeKey: 'lead-followup-' + id + '-' + prior.toISOString() }, { 'payload.followUpAt': prior.toISOString() }],
        }, { $set: { state: 'cancelled', lastError: 'Follow-up time changed or cleared.' } });
    });
    it('does not access data for malformed target or date', async () => {
        await cancelQueuedLeadFollowUpReminders('../other', prior);
        await cancelQueuedLeadFollowUpReminders(id, new Date(NaN));
        expect(mocks.connect).not.toHaveBeenCalled();
        expect(mocks.update).not.toHaveBeenCalled();
    });
});
