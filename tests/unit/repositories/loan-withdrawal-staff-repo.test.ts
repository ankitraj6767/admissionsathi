import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ update: vi.fn(), one: vi.fn(), read: vi.fn(), write: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: vi.fn() }));
vi.mock('@/db/models/lead.model', () => ({ Lead: { findOneAndUpdate: m.update, updateOne: m.one }, LeadActivity: {} }));
import { updateLead, bulkUpdateLeads } from '@/db/repositories/lead.repository';
const first = '507f1f77bcf86cd799439abc', second = '507f1f77bcf86cd799439012';
beforeEach(() => {
    vi.resetAllMocks();
    m.update.mockReturnValue({ lean: () => ({ exec: m.read }) }); m.read.mockResolvedValue(null);
    m.one.mockImplementation(() => ({ exec: m.write }));
});
describe('dedicated CRM withdrawal marker CAS', () => {
    it('matches absent marker in the actual single-row write and cannot mutate the marker', async () => {
        expect(await updateLead(first, { status: 'contacted' })).toBeNull();
        expect(m.update).toHaveBeenCalledWith({ _id: first, ownerWithdrawnAt: { $exists: false }, isDeleted: { $ne: true } }, { $set: { status: 'contacted' } }, { new: true });
        await expect(updateLead(first, { ownerWithdrawnAt: new Date() })).rejects.toThrow('not editable');
        await expect(updateLead(first, {}, ['ownerWithdrawnAt'])).rejects.toThrow('not editable');
        expect(m.update).toHaveBeenCalledTimes(1);
    });
    it('skips changed/withdrawn rows and returns only actually modified IDs for bulk audit/activity', async () => {
        m.write.mockResolvedValueOnce({ modifiedCount: 0 }).mockResolvedValueOnce({ modifiedCount: 1 });
        expect(await bulkUpdateLeads([first, second, first.toUpperCase()], { status: 'follow_up' })).toEqual([second]);
        expect(m.one).toHaveBeenCalledTimes(2);
        expect(m.one).toHaveBeenCalledWith({ _id: first, ownerWithdrawnAt: { $exists: false }, isDeleted: { $ne: true } }, { $set: { status: 'follow_up' } });
    });
});
