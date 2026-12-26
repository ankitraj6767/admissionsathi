import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ connect: vi.fn(), exists: vi.fn(), time: vi.fn(), exec: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: m.connect }));
vi.mock('@/db/models/lead.model', () => ({ Lead: { exists: m.exists } }));
import { isCurrentLeadFollowUpReminder } from '@/db/repositories/lead-follow-up-delivery.repository';

const id = '507f1f77bcf86cd799439011', iso = '2026-12-25T18:35:00.000Z';
const row = { event: 'lead.follow_up_reminder', audience: 'staff' as const, channel: 'in_app', actionUrl: '/admin/leads/' + id, payload: { followUpAt: iso } };
beforeEach(() => {
    vi.resetAllMocks();
    m.exists.mockReturnValue({ maxTimeMS: m.time });
    m.time.mockReturnValue({ exec: m.exec }); m.exec.mockResolvedValue({ _id: id });
});
describe('exact claimed staff reminder live read', () => {
    it('matches exact lead, timestamp, nondeleted and absent withdrawal marker; supports exact legacy key', async () => {
        expect(await isCurrentLeadFollowUpReminder(row)).toBe(true);
        expect(m.exists).toHaveBeenCalledExactlyOnceWith({ _id: id, isDeleted: { $ne: true }, ownerWithdrawnAt: { $exists: false }, followUpAt: new Date(iso) });
        expect(await isCurrentLeadFollowUpReminder({ ...row, payload: undefined, dedupeKey: 'lead-followup-' + id + '-' + iso })).toBe(true);
        expect(m.time).toHaveBeenCalledWith(4000);
    });
    it('fails closed for malformed routes/times/audience/channel and never falls back from a bad provided timestamp', async () => {
        for (const candidate of [
            { ...row, actionUrl: row.actionUrl + '?other=1' }, { ...row, audience: 'user' as const },
            { ...row, channel: 'email' }, { ...row, payload: { followUpAt: '2026-02-30T00:00:00.000Z' } },
            { ...row, payload: { followUpAt: 'invalid' }, dedupeKey: 'lead-followup-' + id + '-' + iso },
            { ...row, payload: undefined, dedupeKey: 'lead-followup-OTHER-' + iso },
        ]) expect(await isCurrentLeadFollowUpReminder(candidate)).toBe(false);
        expect(m.connect).not.toHaveBeenCalled();
    });
    it('cancels obsolete or withdrawn rows on a healthy no-match; outages throw safe retry error', async () => {
        m.exec.mockResolvedValueOnce(null).mockRejectedValueOnce(new Error('private DB details'));
        expect(await isCurrentLeadFollowUpReminder(row)).toBe(false);
        await expect(isCurrentLeadFollowUpReminder(row)).rejects.toThrow('Current lead follow-up could not be verified.');
    });
});
