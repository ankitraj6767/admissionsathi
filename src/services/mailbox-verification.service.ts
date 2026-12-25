import 'server-only';
import { env } from '@/lib/env';
import { configuredCapabilityOrigin, newsletterProviderAvailable } from '@/lib/newsletter-capabilities';
import { deriveMailboxProof, hashMailboxProof, matchesMailboxProof, mailboxVerificationUrl } from '@/lib/auth/mailbox-verification-proof';
import { renderEmailHtml } from '@/emails/layout';
import {
    claimMailboxVerification, findClaimedMailboxVerification, finishMailboxVerificationDispatch,
    redeemMailboxVerification, reserveMailboxVerification,
} from '@/db/repositories/mailbox-verification.repository';
import { logger } from '@/lib/logger';

export function mailboxVerificationProviderReady(): boolean {
    // Shared operator-controlled HTTPS capability origin and real-provider
    // readiness, not the optional newsletter feature setting.
    return newsletterProviderAvailable(env, env.CAPABILITY_EMAIL_ORIGIN);
}

export async function requestMailboxVerification(ownerId: string, ownerEmail: string): Promise<string | null> {
    if (!mailboxVerificationProviderReady()) return null;
    return reserveMailboxVerification(ownerId, ownerEmail, env.AUTH_SECRET);
}

type Sender = (message: { to: string; subject: string; body: string; html: string }) => Promise<{ ok: boolean; providerId?: string }>;

export async function processMailboxVerificationDeliveries(send: Sender, opts: { id?: string; limit?: number } = {}) {
    const counts = { processed: 0, sent: 0, failed: 0, cancelled: 0 };
    if (!mailboxVerificationProviderReady()) return counts;
    const limit = opts.id ? 1 : Math.max(0, Math.min(10, Math.floor(opts.limit ?? 10)));
    for (let i = 0; i < limit; i++) {
        const claim = await claimMailboxVerification(new Date(), opts.id);
        if (!claim) break;
        counts.processed++;
        try {
            const row = mailboxVerificationProviderReady() ? await findClaimedMailboxVerification(claim) : null;
            const origin = configuredCapabilityOrigin(env.CAPABILITY_EMAIL_ORIGIN);
            if (!row || !origin) {
                await finishMailboxVerificationDispatch(claim, 'cancelled');
                counts.cancelled++;
                continue;
            }
            const verification = row.emailVerification;
            const proof = deriveMailboxProof(env.AUTH_SECRET, String(row._id), row.email, verification.credentialVersion, verification.generation);
            if (!matchesMailboxProof(proof, verification.tokenHash)) {
                await finishMailboxVerificationDispatch(claim, 'cancelled');
                counts.cancelled++;
                continue;
            }
            const link = mailboxVerificationUrl(origin, proof);
            const subject = 'Verify your Admission Sathi account email';
            const copy = 'A signed-in Admission Sathi account requested mailbox verification. If you requested this, open the link while signed in to the same account and explicitly verify your email within 48 hours. If you did not request it, ignore the message. This does not subscribe you to marketing, change your password or sign you out.';
            const result = await send({
                to: row.email, subject,
                body: `${copy}\n\nVerify email: ${link}`,
                html: renderEmailHtml({ title: subject, body: copy, action: { label: 'Verify account email', url: link } }),
            });
            const accepted = result.ok && typeof result.providerId === 'string' && !!result.providerId.trim() && result.providerId !== 'console';
            await finishMailboxVerificationDispatch(claim, accepted ? 'accepted' : 'failed');
            if (accepted) counts.sent++; else counts.failed++;
        } catch {
            // Provider errors may include personal data or URLs. No content or
            // token is logged and ambiguous acceptance is not auto-retried.
            logger.warn('account.mailbox_dispatch_failed');
            await finishMailboxVerificationDispatch(claim, 'failed');
            counts.failed++;
        }
    }
    return counts;
}

export async function completeMailboxVerification(ownerId: string, ownerEmail: string, token: string): Promise<boolean> {
    if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return false;
    return redeemMailboxVerification(ownerId, ownerEmail, hashMailboxProof(token));
}
