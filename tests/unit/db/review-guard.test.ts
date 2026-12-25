import { describe, expect, it, vi, beforeEach } from 'vitest';
const calls = vi.hoisted(() => ({ updateOne: vi.fn(), updateMany: vi.fn(), deleteMany: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: async () => undefined }));
vi.mock('@/db/models/review-submission-guard.model', () => ({ ReviewSubmissionGuard: calls }));
import { acquireReviewGuard, extendReviewGuard, releaseReviewGuard } from '@/db/repositories/review-guard.repository';
const now = new Date('2026-12-26T00:00:00Z');
beforeEach(() => { vi.resetAllMocks(); calls.updateOne.mockImplementation(() => ({ exec: async () => ({ matchedCount: 0, upsertedCount: 1 }) })); calls.updateMany.mockImplementation(() => ({ exec: async () => ({ matchedCount: 2 }) })); calls.deleteMany.mockImplementation(() => ({ exec: async () => ({ deletedCount: 1 }) })); });
describe('review identity lease query semantics', () => {
    it('acquires unique sorted identities using an expiry predicate and conditional upsert', async () => {
        const lease = await acquireReviewGuard(['b', 'a', 'b'], now, 1000);
        expect(lease?.keys).toEqual(['a', 'b']);
        expect(calls.updateOne).toHaveBeenNthCalledWith(1, { _id: 'a', expiresAt: { $lte: now } }, { $set: { leaseId: lease?.leaseId, expiresAt: new Date(now.getTime() + 1000) } }, { upsert: true });
        expect(calls.updateOne).toHaveBeenNthCalledWith(2, { _id: 'b', expiresAt: { $lte: now } }, { $set: { leaseId: lease?.leaseId, expiresAt: new Date(now.getTime() + 1000) } }, { upsert: true });
        await extendReviewGuard(lease!, new Date('2027-01-25T00:00:00Z'));
        expect(calls.updateMany).toHaveBeenCalledWith({ _id: { $in: ['a', 'b'] }, leaseId: lease?.leaseId }, { $set: { expiresAt: new Date('2027-01-25T00:00:00Z') } });
        await releaseReviewGuard(lease!);
        expect(calls.deleteMany).toHaveBeenCalledWith({ _id: { $in: ['a', 'b'] }, leaseId: lease?.leaseId });
    });
    it('a duplicate-key conflict releases only identities actually acquired by this lease', async () => {
        calls.updateOne.mockImplementationOnce(() => ({ exec: async () => ({ matchedCount: 0, upsertedCount: 1 }) })).mockImplementationOnce(() => ({ exec: async () => { throw Object.assign(new Error('duplicate'), { code: 11000 }); } }));
        expect(await acquireReviewGuard(['a', 'b'], now)).toBeNull();
        expect(calls.deleteMany).toHaveBeenCalledExactlyOnceWith({ _id: { $in: ['a'] }, leaseId: expect.any(String) });
    });
});
