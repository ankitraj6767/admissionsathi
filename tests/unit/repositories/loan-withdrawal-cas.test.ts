import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m = vi.hoisted(() => ({ connect: vi.fn(), findOne: vi.fn(), read: vi.fn(), update: vi.fn(), write: vi.fn(), exists: vi.fn(), existsRead: vi.fn(), list: vi.fn(), listRead: vi.fn(), distinct: vi.fn(), distinctRead: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: m.connect }));
vi.mock('@/db/models/lead.model', () => ({ Lead: { findOne: m.findOne, updateOne: m.update, find: m.list } }));
vi.mock('@/db/models/counselling.model', () => ({ CounsellingBooking: { exists: m.exists, distinct: m.distinct } }));
import { withdrawOwnedLoanEnquiry, listOwnerLoanEnquiries } from '@/db/repositories/loan-enquiry.repository';
import { loanWithdrawalRevision } from '@/lib/finance/loan-withdrawal-revision';

const owner = String(new Types.ObjectId()), enquiry = new Types.ObjectId();
const prior = new Date('2026-12-20'), updatedAt = new Date('2026-12-21');
const row = { _id: enquiry, status: 'follow_up', updatedAt, followUpAt: prior, bookings: [] };
const revision = loanWithdrawalRevision(row)!;
beforeEach(() => {
    vi.resetAllMocks();
    m.findOne.mockReturnValue({ select: () => ({ slice: () => ({ maxTimeMS: () => ({ lean: () => ({ exec: m.read }) }) }) }) });
    m.read.mockResolvedValue(row);
    m.update.mockReturnValue({ exec: m.write }); m.write.mockResolvedValue({ matchedCount: 1 });
    m.exists.mockReturnValue({ maxTimeMS: () => ({ exec: m.existsRead }) }); m.existsRead.mockResolvedValue(null);
    m.list.mockReturnValue({ select: () => ({ slice: () => ({ sort: () => ({ limit: () => ({ maxTimeMS: () => ({ lean: () => ({ exec: m.listRead }) }) }) }) }) }) });
    m.listRead.mockResolvedValue([row]);
    m.distinct.mockReturnValue({ maxTimeMS: () => ({ exec: m.distinctRead }) }); m.distinctRead.mockResolvedValue([]);
});
describe('exact owner-only internal loan withdrawal', () => {
    it('closes only the exact still-open unchanged row, clears follow-up and preserves all other records', async () => {
        const result = await withdrawOwnedLoanEnquiry(owner, String(enquiry), revision);
        expect(result).toMatchObject({ changed: true, withdrawnAt: expect.any(Date), priorFollowUp: prior, priorStatus: 'follow_up' });
        expect(m.findOne.mock.calls[0][0]).toEqual({ _id: String(enquiry), user: owner, source: 'loan_enquiry', isDeleted: { $ne: true } });
        expect(m.update).toHaveBeenCalledExactlyOnceWith({
            _id: String(enquiry), user: owner, source: 'loan_enquiry', isDeleted: { $ne: true }, status: 'follow_up',
            updatedAt: { $eq: updatedAt }, followUpAt: { $eq: prior }, ownerWithdrawnAt: { $exists: false },
            convertedAt: { $exists: false }, predictionSession: { $exists: false }, bookings: { $size: 0 },
        }, { $set: { status: 'closed', ownerWithdrawnAt: expect.any(Date) }, $unset: { followUpAt: '' } }, { runValidators: true });
    });
    it('rejects foreign, missing, malformed, already-converted, session-linked or stale records without writes', async () => {
        expect(await withdrawOwnedLoanEnquiry('wrong', String(enquiry), revision)).toBeNull();
        expect(m.connect).not.toHaveBeenCalled();
        for (const stale of [null, { ...row, status: 'converted' }, { ...row, bookings: [new Types.ObjectId()] }, { ...row, updatedAt: new Date('2026-12-22') }, { ...row, predictionSession: new Types.ObjectId() }, { ...row, status: 'session_scheduled' }, { ...row, convertedAt: new Date() }]) {
            m.read.mockResolvedValueOnce(stale);
            expect(await withdrawOwnedLoanEnquiry(owner, String(enquiry), revision)).toBeNull();
        }
        expect(m.update).not.toHaveBeenCalled();
    });
    it('withholds recovery for legacy reverse-linked bookings and fails closed on reverse check outage', async () => {
        m.distinctRead.mockResolvedValueOnce([enquiry]);
        const [linked] = await listOwnerLoanEnquiries(owner);
        expect(m.distinct).toHaveBeenCalledExactlyOnceWith('lead', { lead: { $in: [enquiry] } });
        expect(linked.hasLinkedBooking).toBe(true);
        expect(loanWithdrawalRevision(linked)).toBeUndefined();
        m.existsRead.mockResolvedValueOnce({ _id: new Types.ObjectId() });
        expect(await withdrawOwnedLoanEnquiry(owner, String(enquiry), revision)).toBeNull();
        expect(m.exists).toHaveBeenCalledWith({ lead: enquiry });
        m.existsRead.mockRejectedValueOnce(new Error('unavailable'));
        await expect(withdrawOwnedLoanEnquiry(owner, String(enquiry), revision)).rejects.toThrow('unavailable');
        expect(m.update).not.toHaveBeenCalled();
    });
    it('reports a competing admin mutation or linked booking winning CAS as conflict', async () => {
        m.write.mockResolvedValueOnce({ matchedCount: 0 });
        expect(await withdrawOwnedLoanEnquiry(owner, String(enquiry), revision)).toBeNull();
    });
    it('returns an idempotent already-withdrawn result to the exact owner only', async () => {
        m.read.mockResolvedValueOnce({ ...row, status: 'closed', ownerWithdrawnAt: prior });
        expect(await withdrawOwnedLoanEnquiry(owner, String(enquiry), revision)).toEqual({ changed: false, withdrawnAt: prior });
        expect(m.update).not.toHaveBeenCalled();
    });
});
