import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ create: vi.fn(), update: vi.fn(), read: vi.fn(), lean: vi.fn(), exec: vi.fn(), connect: vi.fn() }));
vi.mock('@/db/connect', () => ({ connectToDatabase: mock.connect }));
vi.mock('@/db/models/system.model', () => ({ Comparison: { create: mock.create, updateOne: mock.update, findOneAndUpdate: mock.read } }));
import { createComparisonShare, readPublicComparisonShare, revokePublicComparisonShare } from '@/db/repositories/system.repository';
import { lookupComparisonShare, mintComparisonShare } from '@/lib/comparison-share-access';
beforeEach(() => {
    vi.resetAllMocks();
    mock.read.mockReturnValue({ lean: mock.lean });
    mock.lean.mockReturnValue({ exec: mock.exec });
    mock.update.mockReturnValue({ exec: mock.exec });
});
describe('atomic comparison share repository', () => {
    it('uses create only; duplicate key never updates an existing owner', async () => {
        mock.create.mockRejectedValue({ code: 11000 });
        const input = { shareId: 'hash', collegeSlugs: ['a','b'], colleges: [], shareExpiresAt: new Date() };
        await expect(createComparisonShare(input)).rejects.toEqual({ code: 11000 });
        expect(mock.create).toHaveBeenCalledWith(input);
        expect(mock.update).not.toHaveBeenCalled();
    });
    it('queries exact active token and obtains only public slugs within atomic view-count operation', async () => {
        const share = mintComparisonShare();
        mock.exec.mockResolvedValue({ collegeSlugs: ['a', 'b'] });
        expect(await readPublicComparisonShare(lookupComparisonShare(share.shareId)!)).toEqual({ collegeSlugs: ['a', 'b'] });
        expect(mock.read).toHaveBeenCalledWith(
            { shareId: share.storedId, shareRevokedAt: { $exists: false }, shareExpiresAt: { $gt: expect.any(Date) } },
            { $inc: { viewCount: 1 } }, { new: true, projection: { _id: 0, collegeSlugs: 1 }, timestamps: false },
        );
    });
    it('does not allow read-token or legacy-revoke claims and fails closed on scoped no-match', async () => {
        const share = mintComparisonShare();
        expect(await revokePublicComparisonShare({ token: share.shareId })).toBe(false);
        expect(await revokePublicComparisonShare({ token: 'legacy12', userId: '507f1f77bcf86cd799439011' })).toBe(false);
        expect(mock.update).not.toHaveBeenCalled();
        mock.exec.mockResolvedValue({ acknowledged: true, modifiedCount: 0 });
        expect(await revokePublicComparisonShare({ token: share.shareId, guestProof: share.revocationProof })).toBe(false);
        expect(mock.update).toHaveBeenCalledWith(expect.objectContaining({
            user: null, shareId: share.storedId, guestRevocationHash: share.guestRevocationHash, shareRevokedAt: { $exists: false },
        }), { $set: { shareRevokedAt: expect.any(Date) } });
    });
});
