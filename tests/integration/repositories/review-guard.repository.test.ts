import { describe, expect, it } from 'vitest';
import { acquireReviewGuard, extendReviewGuard, releaseReviewGuard } from '@/db/repositories/review-guard.repository';
import { ReviewSubmissionGuard } from '@/db/models/review-submission-guard.model';
import { reviewIdentityKeys } from '@/lib/review-guard-key';

describe('atomic review guard on real MongoDB', () => {
    it('serializes concurrent guest and account submissions on a shared email key', async () => {
        const guest = reviewIdentityKeys('college', 'student@example.com');
        const signed = reviewIdentityKeys('college', 'student@example.com', 'user');
        const leases = await Promise.all([acquireReviewGuard(guest), acquireReviewGuard(signed)]);
        const wins = leases.filter(Boolean);
        expect(wins).toHaveLength(1);
        expect(await ReviewSubmissionGuard.countDocuments()).toBe(wins[0]!.keys.length);
        await extendReviewGuard(wins[0]!, new Date(Date.now() + 30 * 86_400_000));
        expect(await acquireReviewGuard(guest)).toBeNull();
    });
    it('reclaims expired lease regardless of TTL cleanup and stale release cannot delete the current owner', async () => {
        const keys = reviewIdentityKeys('college', 'student@example.com');
        const old = await acquireReviewGuard(keys, new Date(Date.now() - 120_000), 10_000);
        expect(old).not.toBeNull();
        const fresh = await acquireReviewGuard(keys, new Date(), 60_000);
        expect(fresh).not.toBeNull();
        await releaseReviewGuard(old!);
        expect(await ReviewSubmissionGuard.findById(keys[0]).lean()).toMatchObject({ leaseId: fresh!.leaseId });
        await releaseReviewGuard(fresh!);
        expect(await ReviewSubmissionGuard.countDocuments()).toBe(0);
    });
});
