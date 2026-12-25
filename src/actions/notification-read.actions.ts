'use server';

import { revalidatePath } from 'next/cache';
import { requireActor } from '@/lib/auth/session';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import { markNotificationRead } from '@/services/notification.service';
import type { ActionResult } from '@/types/common';

/** Marks only a delivered in-app row of the live signed-in account.
 * Missing and other-owner IDs return the same generic result. */
export async function markMyNotificationReadAction(id: unknown): Promise<ActionResult<null>> {
    return runAction({ action: 'account.notification_read' }, async () => {
        const actor = await requireActor();
        if (typeof id !== 'string' || !/^[a-f0-9]{24}$/i.test(id)) return fail('Invalid notification.', 'VALIDATION');
        await markNotificationRead(actor.id, id);
        revalidatePath('/dashboard/notifications');
        return succeed(null);
    });
}
