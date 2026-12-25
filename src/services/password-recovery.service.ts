import 'server-only';
import { env } from '@/lib/env';
import { configuredCapabilityOrigin, newsletterProviderAvailable } from '@/lib/newsletter-capabilities';
import { deriveResetProof, hashResetProof, matchesResetProof, resetProofUrl } from '@/lib/auth/password-recovery-proof';
import { hashPassword } from '@/lib/auth/password';
import { renderEmailHtml } from '@/emails/layout';
import {
    claimPasswordReset, findClaimedPasswordReset, findRedeemablePasswordReset,
    finishPasswordResetDispatch, redeemPasswordReset, reservePasswordReset,
} from '@/db/repositories/password-recovery.repository';
import { resetPasswordSchema } from '@/schemas/auth.schema';
import { logger } from '@/lib/logger';

export function passwordRecoveryProviderReady(): boolean {
    return newsletterProviderAvailable(env, env.CAPABILITY_EMAIL_ORIGIN);
}

export async function requestPasswordReset(email: string): Promise<string | null> {
    if (!passwordRecoveryProviderReady()) return null;
    return reservePasswordReset(email, env.AUTH_SECRET);
}

type Sender = (message: { to: string; subject: string; body: string; html: string }) => Promise<{ ok: boolean; providerId?: string }>;

export async function processPasswordResetDeliveries(send: Sender, opts: { id?: string; limit?: number } = {}) {
    const counts = { processed: 0, sent: 0, failed: 0, cancelled: 0 };
    if (!passwordRecoveryProviderReady()) return counts;
    const limit = opts.id ? 1 : Math.max(0, Math.min(10, Math.floor(opts.limit ?? 10)));
    for (let i = 0; i < limit; i++) {
        const claim = await claimPasswordReset(new Date(), opts.id);
        if (!claim) break;
        counts.processed++;
        try {
            const row = passwordRecoveryProviderReady() ? await findClaimedPasswordReset(claim) : null;
            const origin = configuredCapabilityOrigin(env.CAPABILITY_EMAIL_ORIGIN);
            if (!row || !origin) {
                await finishPasswordResetDispatch(claim, 'cancelled');
                counts.cancelled++;
                continue;
            }
            const reset = row.passwordReset;
            const proof = deriveResetProof(env.AUTH_SECRET, String(row._id), row.email, reset.credentialVersion, reset.generation);
            if (!matchesResetProof(proof, reset.tokenHash)) {
                await finishPasswordResetDispatch(claim, 'cancelled');
                counts.cancelled++;
                continue;
            }
            const link = resetProofUrl(origin, proof);
            const subject = 'Reset your Admission Sathi password';
            const copy = 'A password reset was requested for this account. If you requested it, open the link and choose a new password within one hour of the request. A successful reset signs your account out of previously issued sessions. If you did not request it, ignore this email. Your password has not changed.';
            const result = await send({
                to: row.email, subject,
                body: `${copy}\n\nReset password: ${link}`,
                html: renderEmailHtml({ title: subject, body: copy, action: { label: 'Choose a new password', url: link } }),
            });
            const accepted = result.ok && typeof result.providerId === 'string' && !!result.providerId.trim() && result.providerId !== 'console';
            await finishPasswordResetDispatch(claim, accepted ? 'accepted' : 'failed');
            if (accepted) counts.sent++; else counts.failed++;
        } catch {
            // Avoid retrying a potentially accepted provider request; no private
            // recipient, proof, body, provider error or credential is logged.
            logger.warn('account.recovery_dispatch_failed');
            await finishPasswordResetDispatch(claim, 'failed');
            counts.failed++;
        }
    }
    return counts;
}

export type ResetResult = { ok: true; userId: string } | { ok: false };

/** Mailbox proof is required before password hashing or mutation. */
export async function completePasswordReset(token: string, password: string): Promise<ResetResult> {
    if (!resetPasswordSchema.safeParse({ token, password, confirmPassword: password }).success) return { ok: false };
    const hash = hashResetProof(token);
    const row = await findRedeemablePasswordReset(hash);
    if (!row) return { ok: false };
    const changed = await redeemPasswordReset(row, hash, await hashPassword(password));
    return changed ? { ok: true, userId: String(row._id) } : { ok: false };
}
