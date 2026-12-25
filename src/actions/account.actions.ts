'use server';

import { after } from 'next/server';
import { createHmac } from 'node:crypto';
import { revalidatePath } from 'next/cache';
import {
    forgotPasswordSchema,
    notificationPreferencesSchema,
    resetPasswordSchema,
    updateProfileSchema,
} from '@/schemas/auth.schema';
import { requireActor } from '@/lib/auth/session';
import { AuthenticationError, isStaff } from '@/lib/auth/rbac';
import {
    closeAccount,
    saveNotificationPreferences,
    saveProfile,
} from '@/services/account.service';
import { completePasswordReset, passwordRecoveryProviderReady, requestPasswordReset } from '@/services/password-recovery.service';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import { buildAccountExport } from '@/services/account-export.service';
import { recordAudit, recordRequiredAudit } from '@/services/audit.service';
import { rateLimit } from '@/lib/rate-limit';
import { fail, runAction, succeed } from '@/lib/action-helpers';
import type { ActionResult } from '@/types/common';

/** Identical response, including missing/inactive/SSO-only accounts, provider-off
 * mode and limited requests. Account-specific reads occur after the response. */
const RESET_REQUESTED_MESSAGE = 'If this address is eligible and email delivery is available, check your inbox for a reset link. It may take time. If you use Google sign-in, continue with Google.';

export async function requestPasswordResetAction(input: unknown): Promise<ActionResult<null>> {
    const parsed = forgotPasswordSchema.safeParse(input);
    if (!parsed.success) return fail('Enter a valid email address.', 'VALIDATION');
    try {
        const identifier = createHmac('sha256', env.AUTH_SECRET).update('reset-request:' + parsed.data.email).digest('hex');
        const [address, client] = await Promise.all([
            rateLimit({ key: 'auth:reset:address', limit: 3, windowSeconds: 900, identifier }),
            rateLimit({ key: 'auth:reset:client', limit: 10, windowSeconds: 900 }),
        ]);
        if (address.success && client.success && passwordRecoveryProviderReady()) {
            after(async () => {
                try {
                    const id = await requestPasswordReset(parsed.data.email);
                    if (id) {
                        const { dispatchPasswordResetDeliveries } = await import('@/services/notification.service');
                        await dispatchPasswordResetDeliveries({ id });
                    }
                } catch { logger.warn('account.recovery_request_failed'); }
            });
        }
    } catch { logger.warn('account.recovery_request_unavailable'); }
    return succeed(null, RESET_REQUESTED_MESSAGE);
}

export async function resetPasswordAction(input: unknown): Promise<ActionResult<null>> {
    const parsed = resetPasswordSchema.safeParse(input);
    if (!parsed.success) return fail('The link or new password is invalid. Check the password requirements or request a fresh link.', 'VALIDATION');
    try {
        const limited = await rateLimit({ key: 'auth:reset:redeem', limit: 10, windowSeconds: 900 });
        if (!limited.success) return fail('Too many attempts. Please wait before trying again.', 'RATE_LIMITED');
        const result = await completePasswordReset(parsed.data.token, parsed.data.password);
        if (!result.ok) return fail('This reset link is invalid or has expired. Request a fresh link.', 'VALIDATION');
        try {
            await recordAudit({ action: 'account.password_reset', entity: 'User', entityId: result.userId });
        } catch { logger.warn('account.recovery_audit_failed'); }
        return succeed(null, 'Password updated. Sign in again with your new password.');
    } catch {
        // Do not serialize exception contents from credential operations.
        logger.warn('account.recovery_redeem_failed');
        return fail('The password could not be reset. Please retry or request a fresh link.', 'INTERNAL');
    }
}

export async function updateProfileAction(input: unknown): Promise<ActionResult<{ id: string; revision: string }>> {
    return runAction({ action: 'account.update_profile' }, async () => {
        const actor = await requireActor();
        const data = updateProfileSchema.parse(input);

        const revision = await saveProfile(actor.id, data);

        revalidatePath('/dashboard/profile');
        return succeed({ id: actor.id, revision }, 'Profile updated.');
    });
}

export async function updateNotificationPreferencesAction(
    input: unknown,
): Promise<ActionResult<{ id: string; preferencesRevision: string }>> {
    return runAction({ action: 'account.update_notifications' }, async () => {
        const actor = await requireActor();
        const data = notificationPreferencesSchema.parse(input);

        const preferencesRevision = await saveNotificationPreferences(actor.id, data);

        revalidatePath('/dashboard/profile');
        return succeed({ id: actor.id, preferencesRevision }, 'Notification preferences saved.');
    });
}

/** Explicit private, bounded account snapshot. Never return the file if
 * ownership/read or the required release audit cannot be established. */
export async function exportMyDataAction(): Promise<ActionResult<{ json: string; partial: boolean }>> {
    try {
        const actor = await requireActor();
        const limited = await rateLimit({ key: 'account:export', identifier: actor.id, limit: 5, windowSeconds: 900 });
        if (!limited.success) return fail('Too many export requests. Please wait before trying again.', 'RATE_LIMITED');
        const data = await buildAccountExport(actor.id);
        await recordRequiredAudit({
            actor, action: 'account.export', entity: 'User', entityId: actor.id,
            // Counts/coverage only; never log exported personal content or links.
            newValues: { partial: data.partial, sections: data.sections },
        });
        return succeed({ json: data.json, partial: data.partial }, data.partial
            ? 'A bounded export is ready; see its coverage metadata for limits.'
            : 'Your bounded account export is ready.');
    } catch (error) {
        if (error instanceof AuthenticationError) return fail('Sign in to download your account data.', 'UNAUTHENTICATED');
        logger.warn('account.export_failed');
        return fail('Could not prepare your private export. Please try again or contact support.', 'INTERNAL');
    }
}

/** Soft-deletes the account and anonymises the profile. */
export async function deleteMyAccountAction(): Promise<ActionResult<{ savedCleanupPending: boolean }>> {
    return runAction({ action: 'account.delete' }, async () => {
        const actor = await requireActor();
        if (isStaff(actor)) {
            return fail('Staff accounts must be closed by another authorised administrator.', 'FORBIDDEN');
        }
        const { savedCleanupPending } = await closeAccount(actor.id);

        try {
            await recordAudit({
                actor,
                action: 'account.delete',
                entity: 'User',
                entityId: actor.id,
                newValues: { savedCleanupPending },
                message: 'Account self-closed at user request',
            });
        } catch { logger.warn('account.closure_audit_failed'); }

        return succeed({ savedCleanupPending }, savedCleanupPending
            ? 'Your account has been closed. Saved-item cleanup is pending.'
            : 'Your account has been closed and saved-item cleanup confirmed.');
    });
}
