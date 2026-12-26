'use server';

import { revalidatePath } from 'next/cache';
import { requireActor } from '@/lib/auth/session';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import { rateLimit } from '@/lib/rate-limit';
import { revokeOwnerComparisonRecord } from '@/db/repositories/owner-comparison-share.repository';
import { exactShareExpiry, objectIdPattern } from '@/lib/owner-comparison-share';
import type { ActionResult } from '@/types/common';

const unavailable = 'This comparison share is unavailable or no longer active. Refresh your records before trying again.';

export async function revokeMyComparisonRecordAction(input: unknown): Promise<ActionResult<null>> {
    return runAction({ action: 'comparison.owner_revoke' }, async () => {
        const actor = await requireActor();
        if (!input || typeof input !== 'object' || Array.isArray(input)) return fail(unavailable, 'NOT_FOUND');
        const data = input as Record<string, unknown>;
        if (Object.keys(data).length !== 2 || typeof data.recordId !== 'string' || !objectIdPattern.test(data.recordId)
            || typeof data.expectedExpiry !== 'string' || !exactShareExpiry(data.expectedExpiry)) return fail(unavailable, 'NOT_FOUND');
        const limited = await rateLimit({ key: 'compare:owner-revoke', identifier: actor.id, limit: 10, windowSeconds: 600 });
        if (!limited.success) return fail('Too many comparison share requests. Please try again later.', 'RATE_LIMITED');
        let revoked: boolean;
        try { revoked = await revokeOwnerComparisonRecord(actor.id, data.recordId, data.expectedExpiry); }
        catch { return fail('Could not confirm share revocation. Refresh your records before trying again.', 'INTERNAL'); }
        if (!revoked) return fail(unavailable, 'NOT_FOUND');
        revalidatePath('/dashboard/comparison-shares');
        return succeed(null, 'Expiring comparison link revoked.');
    });
}
