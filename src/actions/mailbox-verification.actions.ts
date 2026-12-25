'use server';

import { after } from 'next/server';
import { getCurrentActor } from '@/lib/auth/session';
import { rateLimit } from '@/lib/rate-limit';
import { recordAudit } from '@/services/audit.service';
import { fail, succeed } from '@/lib/action-helpers';
import { logger } from '@/lib/logger';
import {
    completeMailboxVerification, mailboxVerificationProviderReady, requestMailboxVerification,
} from '@/services/mailbox-verification.service';
import type { ActionResult } from '@/types/common';

/** No client email, ID, destination, or generation is accepted. */
export async function requestMailboxVerificationAction(): Promise<ActionResult<null>> {
    try {
        const actor = await getCurrentActor();
        if (!actor) return fail('Sign in to the account before requesting email verification.', 'UNAUTHENTICATED');
        if (!mailboxVerificationProviderReady()) return fail('Email verification delivery is currently unavailable. No request was queued.', 'VALIDATION');
        const [account, client] = await Promise.all([
            rateLimit({ key: 'account:mailbox:request', identifier: actor.id, limit: 3, windowSeconds: 86400 }),
            rateLimit({ key: 'account:mailbox:client', limit: 10, windowSeconds: 3600 }),
        ]);
        if (!account.success || !client.success) return fail('Too many verification requests. Please try again later.', 'RATE_LIMITED');
        const id = await requestMailboxVerification(actor.id, actor.email);
        if (!id) return succeed(null, 'No new verification link was queued. Your email may already be verified or a current request may still be pending. Refresh your profile or check your inbox.');
        try {
            after(async () => {
                try {
                    const { dispatchMailboxVerificationDeliveries } = await import('@/services/notification.service');
                    await dispatchMailboxVerificationDeliveries({ id });
                } catch { logger.warn('account.mailbox_after_failed'); }
            });
        } catch { /* The bounded daily worker can claim still-unexpired queued requests. */ }
        return succeed(null, 'Verification request queued. Delivery may take time; the link expires after 48 hours. Open it while signed in to this account.');
    } catch {
        logger.warn('account.mailbox_request_failed');
        return fail('Could not queue verification. Please try again later.', 'INTERNAL');
    }
}

export async function verifyMailboxAction(token: unknown): Promise<ActionResult<null>> {
    try {
        const actor = await getCurrentActor();
        if (!actor) return fail('Sign in to the same account, then reopen your verification email.', 'UNAUTHENTICATED');
        const limited = await rateLimit({ key: 'account:mailbox:redeem', identifier: actor.id, limit: 10, windowSeconds: 900 });
        if (!limited.success) return fail('Too many attempts. Please wait before trying again.', 'RATE_LIMITED');
        if (typeof token !== 'string' || !await completeMailboxVerification(actor.id, actor.email, token)) {
            return fail('This verification link is invalid, expired or not for your current signed-in account. Request a fresh link from your profile.', 'VALIDATION');
        }
        try { await recordAudit({ actor, action: 'account.email_verified', entity: 'User', entityId: actor.id }); }
        catch { logger.warn('account.mailbox_audit_failed'); }
        return succeed(null, 'Email verified. Your sign-in and notification preferences have not changed.');
    } catch {
        logger.warn('account.mailbox_redeem_failed');
        return fail('Could not verify the email. Reopen the link and try again.', 'INTERNAL');
    }
}
