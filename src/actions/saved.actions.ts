'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { createHmac } from 'node:crypto';
import { env } from '@/lib/env';
import { removeSavedItem, toggleSavedItem } from '@/services/saved.service';
import { getCurrentActor } from '@/lib/auth/session';
import { ConflictError, NotFoundError, fail, runAction, succeed } from '@/lib/action-helpers';
import { rateLimit } from '@/lib/rate-limit';
import { SAVED_ENTITY_TYPES, isSavedObjectId, isSavedPublicSlug } from '@/lib/saved-catalogue';
import { logger } from '@/lib/logger';
import type { ActionResult } from '@/types/common';

const savedMutationIdentity = (userId: string) => createHmac('sha256', env.AUTH_SECRET).update(JSON.stringify(['saved-mutation-v1', userId])).digest('hex');

const savedItemSchema = z.object({
    entityType: z.enum(SAVED_ENTITY_TYPES),
    entityId: z.string().refine(isSavedObjectId, 'Invalid catalogue item.'),
    entityName: z.string().max(240).optional(),
    entitySlug: z.string().max(160),
    desiredSaved: z.boolean().optional(),
    note: z.string().max(600).optional(),
});

/** Explicit desired state. Older callers without it ensure saved rather than silently removing a row. */
export async function toggleSavedItemAction(
    input: unknown,
): Promise<ActionResult<{ saved: boolean; changed?: boolean }>> {
    return runAction({ action: 'saved.toggle' }, async () => {
        const actor = await getCurrentActor();
        if (!actor) {
            return fail('Please sign in to save items to your dashboard.', 'UNAUTHENTICATED');
        }

        const data = savedItemSchema.parse(input);

        const desiredSaved = data.desiredSaved ?? true;
        if (desiredSaved && !isSavedPublicSlug(data.entitySlug)) return fail('Invalid catalogue item.', 'VALIDATION');
        if (!(await rateLimit({ key: 'saved:mutation', limit: 60, windowSeconds: 60, identifier: savedMutationIdentity(actor.id) })).success) {
            return fail('Too many saved-item requests. Please try again shortly.', 'RATE_LIMITED');
        }
        let result: { saved: boolean; changed?: boolean };
        try { result = await toggleSavedItem({ userId: actor.id, ...data, desiredSaved, protectApplicationProgress: true }); }
        catch (error) {
            if (error instanceof ConflictError) return fail(error.message, 'CONFLICT');
            if (error instanceof NotFoundError) return fail('Saved item or catalogue entry unavailable.', 'NOT_FOUND');
            logger.warn('saved.mutation_failed');
            return fail('Could not confirm your saved items. Try again.', 'INTERNAL');
        }

        revalidatePath('/dashboard/saved');
        return succeed(result, result.saved ? 'Saved to your dashboard.' : 'Not in your saved items.');
    });
}

export async function removeSavedItemAction(id: string): Promise<ActionResult<{ id: string }>> {
    return runAction({ action: 'saved.remove' }, async () => {
        const actor = await getCurrentActor();
        if (!actor) return fail('Please sign in to continue.', 'UNAUTHENTICATED');

        if (!isSavedObjectId(id)) return fail('Saved item unavailable.', 'NOT_FOUND');
        if (!(await rateLimit({ key: 'saved:mutation', limit: 60, windowSeconds: 60, identifier: savedMutationIdentity(actor.id) })).success) {
            return fail('Too many saved-item requests. Please try again shortly.', 'RATE_LIMITED');
        }
        try {
            if (!await removeSavedItem(actor.id, id, true)) return fail('Saved item unavailable.', 'NOT_FOUND');
        } catch (error) {
            if (error instanceof ConflictError) return fail(error.message, 'CONFLICT');
            logger.warn('saved.remove_failed');
            return fail('Could not remove this item. Try again.', 'INTERNAL');
        }
        revalidatePath('/dashboard/saved');
        return succeed({ id }, 'Removed.');
    });
}
