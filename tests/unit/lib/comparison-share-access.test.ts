import { describe, expect, it } from 'vitest';
import { activeComparisonShareFilter, COMPARISON_SHARE_TTL_MS, comparisonShareRevocationFilter, lookupComparisonShare, mintComparisonShare, publicComparisonShareSlugs, validComparisonShareSelection } from '@/lib/comparison-share-access';
const owner = '507f1f77bcf86cd799439011';
const other = '507f1f77bcf86cd799439012';
const now = new Date('2026-12-26T00:00:00.000Z');
describe('comparison capability access', () => {
    it('uses independent high-entropy read and guest revoke capabilities, hashes only at rest and expires new shares', () => {
        const first = mintComparisonShare(undefined, now);
        const second = mintComparisonShare(undefined, now);
        expect(first.shareId).toMatch(/^c1_[A-Za-z0-9_-]{43}$/);
        expect(first.revocationProof).toMatch(/^r1_[A-Za-z0-9_-]{43}$/);
        expect(first.shareId).not.toBe(second.shareId);
        expect(first.revocationProof).not.toBe(second.revocationProof);
        expect(first.storedId).toMatch(/^sha256_[a-f0-9]{64}$/);
        expect(first.guestRevocationHash).toMatch(/^[a-f0-9]{64}$/);
        expect(first.storedId).not.toContain(first.shareId);
        expect(first.guestRevocationHash).not.toContain(first.revocationProof);
        expect(first.expiresAt.getTime()).toBe(now.getTime() + COMPARISON_SHARE_TTL_MS);
        const lookup = lookupComparisonShare(first.shareId)!;
        expect(lookup.storedId).toBe(first.storedId);
        expect(activeComparisonShareFilter(lookup, now)).toEqual({
            shareId: first.storedId, shareRevokedAt: { $exists: false }, shareExpiresAt: { $gt: now },
        });
        expect(lookupComparisonShare(first.storedId)).toBeNull();
        expect(lookupComparisonShare(first.revocationProof)).toBeNull();
    });
    it('does not allow public read tokens to revoke or account actors to use guest proofs', () => {
        const share = mintComparisonShare(undefined, now);
        expect(comparisonShareRevocationFilter({ token: share.shareId }, now)).toBeNull();
        expect(comparisonShareRevocationFilter({ token: share.shareId, guestProof: share.shareId }, now)).toBeNull();
        expect(comparisonShareRevocationFilter({ token: share.shareId, guestProof: share.revocationProof }, now)).toMatchObject({
            shareId: share.storedId, user: null, guestRevocationHash: share.guestRevocationHash,
        });
        expect(comparisonShareRevocationFilter({ token: share.shareId, userId: other, guestProof: share.revocationProof }, now)).toMatchObject({
            user: other, guestRevocationHash: { $exists: false },
        });
        const account = mintComparisonShare(owner, now);
        expect(account.revocationProof).toBeUndefined();
        expect(comparisonShareRevocationFilter({ token: account.shareId, userId: owner }, now)).toMatchObject({ user: owner });
        expect(comparisonShareRevocationFilter({ token: account.shareId, userId: other }, now)).toMatchObject({ user: other });
        expect(comparisonShareRevocationFilter({ token: account.shareId, userId: 'not-account' }, now)).toBeNull();
    });
    it('preserves valid legacy tokens without migration or inferred expiry and forbids new revoke claims', () => {
        const lookup = lookupComparisonShare('legacy12')!;
        expect(lookup).toEqual({ kind: 'legacy', storedId: 'legacy12' });
        expect(activeComparisonShareFilter(lookup, now)).toMatchObject({ shareId: 'legacy12', shareExpiresAt: { $exists: false } });
        expect(comparisonShareRevocationFilter({ token: 'legacy12', userId: owner })).toBeNull();
        for (const invalid of ['../legacy12', '//evil.test', 'https://example.test', 'legacy12?token=x', 'legacy12\n', 'legacy12%00', {}]) expect(lookupComparisonShare(invalid)).toBeNull();
    });
    it('only permits exact bounded public slugs and rejects malformed or duplicate share creation', () => {
        expect(publicComparisonShareSlugs(['valid-college', 'https://evil.test', 'valid-college', 'another-college', 'too-many'])).toEqual(['valid-college', 'another-college']);
        expect(validComparisonShareSelection(['valid-college', 'another-college'])).toEqual(['valid-college', 'another-college']);
        for (const invalid of [['a,a'], ['a','a'], ['a','b,c'], ['a','B'], ['a','/b'], ['a','b\n'], ['a','b','c','d','e']]) expect(validComparisonShareSelection(invalid)).toBeNull();
    });
});
