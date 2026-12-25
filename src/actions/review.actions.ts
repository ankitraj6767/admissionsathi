'use server';

import { revalidatePath } from 'next/cache';
import { invalidateTag } from '@/lib/revalidate';
import { moderateReviewSchema, reviewFormSchema } from '@/schemas/review.schema';
import { moderateReview, submitReview } from '@/services/review.service';
import { reviewRateIdentity } from '@/lib/review-guard-key';
import { getCurrentActor, requirePermission } from '@/lib/auth/session';
import { RATE_LIMITS, clientFingerprint, rateLimit } from '@/lib/rate-limit';
import { NotFoundError, fail, runAction, succeed } from '@/lib/action-helpers';
import { recordAudit } from '@/services/audit.service';
import { CACHE_TAGS } from '@/lib/cache';
import type { ActionResult } from '@/types/common';

const GUEST_REVIEW_RECEIPT = 'Submission processed. If eligible and new, it will be held for moderation. Duplicate submissions do not create another review. Publication is not guaranteed.';

/** Public review submission. Guests may submit without login, but an
 * unverified claimed email never establishes account ownership. */
export async function submitReviewAction(input: unknown): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: 'review.submit' }, async () => {
        const data = reviewFormSchema.parse(input);
        if (data.website) return succeed({ id: 'received' }, GUEST_REVIEW_RECEIPT);

        const deviceLimit = await rateLimit({ key: 'review:create:device', limit: 12, windowSeconds: 3600 });
        if (!deviceLimit.success) return fail('Too many review requests. Try again later.', 'RATE_LIMITED');
        const actor = await getCurrentActor();
        if (actor && data.email !== actor.email.trim().toLowerCase()) {
            return fail('Use the email on your signed-in account, or sign out to submit as a guest.', 'VALIDATION');
        }
        // A guest-supplied email cannot exhaust the signed account's quota.
        // The signed limit retains the previous stricter three/hour ceiling.
        const limited = actor
            ? await rateLimit({ key: 'review:create:account', limit: RATE_LIMITS.reviewCreate.limit,
                windowSeconds: RATE_LIMITS.reviewCreate.windowSeconds, identifier: reviewRateIdentity('account', actor.id) })
            : await rateLimit({ ...RATE_LIMITS.reviewCreate, identifier: reviewRateIdentity('email', data.email) });
        if (!limited.success) return fail('Too many review requests. Try again later.', 'RATE_LIMITED');
        const { ipHash } = await clientFingerprint();

        const outcome = await submitReview({ ...data, email: actor?.email.trim().toLowerCase() ?? data.email,
            userId: actor?.id, ipHash }).catch(() => {
            throw new Error('Review receipt could not be confirmed. Please try again later.');
        });

        if (outcome.status === 'college_not_found') throw new NotFoundError('College not found.');
        if (outcome.status === 'duplicate') {
            if (!actor) return succeed({ id: 'received' }, GUEST_REVIEW_RECEIPT);
            return fail('A review from this account already exists for this college in the last 30 days. No new review was created.', 'DUPLICATE');
        }
        await recordAudit({
            actor,
            action: 'review.submit',
            entity: 'Review',
            entityId: outcome.id,
            entityLabel: outcome.collegeName,
            newValues: { collegeSlug: outcome.collegeSlug, overall: data.ratings.overall },
        });

        revalidatePath(`/colleges/${outcome.collegeSlug}/reviews`);
        return actor ? succeed({ id: outcome.id }, 'Review received for moderation. Publication is not guaranteed.')
            : succeed({ id: 'received' }, GUEST_REVIEW_RECEIPT);
    });
}

/** Admin moderation: approve / reject / hide / feature, then recompute ratings. */
export async function moderateReviewAction(input: unknown): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: 'review.moderate' }, async () => {
        const actor = await requirePermission('review.moderate');
        const data = moderateReviewSchema.parse(input);

        const review = await moderateReview({ ...data, moderatorId: actor.id });
        if (!review) throw new NotFoundError('Review not found.');

        await recordAudit({
            actor,
            action: 'review.moderate',
            entity: 'Review',
            entityId: review.id,
            entityLabel: review.title,
            previousValues: { moderationStatus: review.previousStatus },
            newValues: { moderationStatus: data.moderationStatus },
        });

        invalidateTag(CACHE_TAGS.reviews);
        invalidateTag(CACHE_TAGS.colleges);
        revalidatePath(`/colleges/${review.collegeSlug}/reviews`);
        revalidatePath('/admin/reviews');

        return succeed({ id: review.id }, 'Review updated.');
    });
}
