import { beforeAll, describe, expect, it } from 'vitest';
import { Types } from 'mongoose';
import { Comparison } from '@/db/models/system.model';
import { createComparisonShare, readPublicComparisonShare, revokePublicComparisonShare } from '@/db/repositories/system.repository';
import { lookupComparisonShare, mintComparisonShare } from '@/lib/comparison-share-access';

const owner = String(new Types.ObjectId());
const other = String(new Types.ObjectId());
const colleges = [new Types.ObjectId(), new Types.ObjectId()];
const collegeSlugs = ['college-one', 'college-two'];
beforeAll(async () => { await Comparison.init(); });

describe('comparison read and revoke real-index safety', () => {
    it('preserves existing record on insert collision, exposes only slugs, and requires owner to revoke', async () => {
        const share = mintComparisonShare(owner);
        const input = { shareId: share.storedId, user: owner, collegeSlugs, colleges, title: 'PRIVATE_OWNER_TITLE', shareExpiresAt: share.expiresAt };
        await createComparisonShare(input);
        await expect(createComparisonShare({ ...input, user: other, title: 'OVERWRITE' })).rejects.toMatchObject({ code: 11000 });
        const stored = await Comparison.findOne({ shareId: share.storedId }).lean().orFail();
        expect(String(stored.user)).toBe(owner);
        expect(stored.title).toBe('PRIVATE_OWNER_TITLE');
        expect(JSON.stringify(stored)).not.toContain(share.shareId);
        const lookup = lookupComparisonShare(share.shareId)!;
        expect(await readPublicComparisonShare(lookup)).toEqual({ collegeSlugs });
        expect(await revokePublicComparisonShare({ token: share.shareId, userId: other })).toBe(false);
        expect(await revokePublicComparisonShare({ token: share.shareId })).toBe(false);
        expect(await revokePublicComparisonShare({ token: share.shareId, userId: owner })).toBe(true);
        expect(await readPublicComparisonShare(lookup)).toBeNull();
        expect(await Comparison.countDocuments({ shareId: share.storedId })).toBe(1);
    });
    it('expires v1 links and guest revoke proof is independent and never exposed publicly', async () => {
        const expired = mintComparisonShare(undefined, new Date('2000-01-01'));
        await createComparisonShare({ shareId: expired.storedId, colleges, collegeSlugs, shareExpiresAt: expired.expiresAt, guestRevocationHash: expired.guestRevocationHash });
        expect(await readPublicComparisonShare(lookupComparisonShare(expired.shareId)!)).toBeNull();
        const active = mintComparisonShare();
        await createComparisonShare({ shareId: active.storedId, colleges, collegeSlugs, shareExpiresAt: active.expiresAt, guestRevocationHash: active.guestRevocationHash });
        expect(await readPublicComparisonShare(lookupComparisonShare(active.shareId)!)).toEqual({ collegeSlugs });
        expect(await revokePublicComparisonShare({ token: active.shareId, guestProof: expired.revocationProof })).toBe(false);
        expect(await revokePublicComparisonShare({ token: active.shareId, userId: owner, guestProof: active.revocationProof })).toBe(false);
        expect(await revokePublicComparisonShare({ token: active.shareId, guestProof: active.revocationProof })).toBe(true);
        expect(await readPublicComparisonShare(lookupComparisonShare(active.shareId)!)).toBeNull();
    });
    it('retains legacy records and avoids migration, takeover or new expiry', async () => {
        const legacy = 'legacy-compare-record-test';
        await Comparison.create({ shareId: legacy, user: owner, anonymousId: 'PRIVATE_ANON', title: 'PRIVATE_TITLE', colleges, collegeSlugs, createdAt: new Date('2000-01-01') });
        expect(await readPublicComparisonShare(lookupComparisonShare(legacy)!)).toEqual({ collegeSlugs });
        expect(await revokePublicComparisonShare({ token: legacy, userId: owner })).toBe(false);
        const row = await Comparison.findOne({ shareId: legacy }).lean().orFail();
        expect(row.shareExpiresAt).toBeUndefined();
        expect(row.shareRevokedAt).toBeUndefined();
        expect(row.title).toBe('PRIVATE_TITLE');
    });
});
