'use server';

import { z } from 'zod';
import { saveComparison, revokeComparisonShare, type CreatedComparisonShare } from '@/services/comparison.service';
import { rateLimit } from '@/lib/rate-limit';
import { getCurrentActor } from '@/lib/auth/session';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import type { ActionResult } from '@/types/common';

const saveComparisonSchema = z.object({
    slugs: z.array(z.string().regex(/^[a-z0-9][a-z0-9-]{0,139}$/).refine(slug => !/\s/.test(slug))).min(2, 'Select at least two colleges').max(4).refine(slugs => new Set(slugs).size === slugs.length, 'Select distinct colleges'),
    title: z.string().max(200).optional(),
    ownerOnly: z.literal(true).optional(),
    // Older callers may include an anonymous tracking identifier; it is ignored.
});

/** Creates an expiring public read capability. The guest revoke proof, when returned, is private. */
export async function saveComparisonAction(
    input: unknown,
): Promise<ActionResult<CreatedComparisonShare>> {
    return runAction({ action: 'comparison.save' }, async () => {
        const parsed = saveComparisonSchema.safeParse(input);
        if (!parsed.success) {
            return fail('Select at least two colleges to share a comparison.', 'VALIDATION');
        }

        const actor = await getCurrentActor();
        if (parsed.data.ownerOnly && !actor) return fail('Sign in to create an account-managed comparison link.', 'UNAUTHENTICATED');
        const limit = await rateLimit({ key: 'compare:share-create', limit: 10, windowSeconds: 3600, identifier: actor?.id });
        if (!limit.success) return fail('Too many comparison share requests. Please try again later.', 'RATE_LIMITED');
        const share = await saveComparison({
            slugs: parsed.data.slugs,
            title: parsed.data.ownerOnly ? undefined : parsed.data.title,
            userId: actor?.id,
        });

        return succeed(share, 'Share link created. It expires in 30 days.');
    });
}

const revokeComparisonSchema = z.object({
    shareId: z.string().min(1).max(80),
    revocationProof: z.string().max(80).optional(),
});

/** Revoke an exact active share. Public read tokens never authorize guest
 * revocation; a signed-in actor must own the record. */
export async function revokeComparisonShareAction(input: unknown): Promise<ActionResult<null>> {
    return runAction({ action: 'comparison.revoke' }, async () => {
        const parsed = revokeComparisonSchema.safeParse(input);
        if (!parsed.success) return fail('Share could not be revoked with the supplied authorization.', 'NOT_FOUND');
        const actor = await getCurrentActor();
        const limit = await rateLimit({ key: 'compare:share-revoke', limit: 10, windowSeconds: 600, identifier: actor?.id });
        if (!limit.success) return fail('Too many comparison share requests. Please try again later.', 'RATE_LIMITED');
        const revoked = await revokeComparisonShare({
            token: parsed.data.shareId, userId: actor?.id, guestProof: parsed.data.revocationProof,
        });
        return revoked ? succeed(null, 'Share link revoked.') : fail('Share could not be revoked with the supplied authorization.', 'NOT_FOUND');
    });
}
