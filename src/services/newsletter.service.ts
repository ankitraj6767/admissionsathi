import 'server-only';
import { env } from '@/lib/env';
import { logger } from '@/lib/logger';
import {
    configuredCapabilityOrigin, deriveNewsletterCapability, matchesNewsletterHash, newsletterCapabilityUrl, newsletterEmailId,
    newsletterProviderAvailable,
} from '@/lib/newsletter-capabilities';
import {
    claimNewsletterConfirmation, findClaimedNewsletterConfirmation,
    finishNewsletterConfirmation, newsletterEnabledForCollection,
} from '@/db/repositories/newsletter.repository';
import type { NewsletterSubscriptionDoc } from '@/db/models/newsletter.model';
import { renderEmailHtml } from '@/emails/layout';

export function newsletterProviderReady(): boolean {
    return newsletterProviderAvailable(env, env.CAPABILITY_EMAIL_ORIGIN);
}

export async function newsletterCollectionAvailable(): Promise<boolean> {
    if (!newsletterProviderReady()) return false;
    try { return await newsletterEnabledForCollection(); }
    catch { return false; }
}

export interface ConfirmationMessage { to: string; subject: string; body: string; html: string }
type Sender = (message: ConfirmationMessage) => Promise<{ ok: boolean; providerId?: string }>;

export function buildNewsletterConfirmation(row: NewsletterSubscriptionDoc, secret: string, origin: string, now = new Date()): ConfirmationMessage | null {
    if (row.status !== 'pending' || row.consentGiven !== true || row.confirmationDelivery !== 'processing'
        || !row.confirmationExpiresAt || row.confirmationExpiresAt <= now
        || newsletterEmailId(row.email) !== row._id) return null;
    // Generate only now, using the current generation and verify the stored
    // hashes. A changed secret can never emit a different usable capability.
    const confirm = deriveNewsletterCapability(secret, row._id, row.generation, 'confirm');
    const unsubscribe = deriveNewsletterCapability(secret, row._id, row.generation, 'unsubscribe');
    if (!row.confirmationTokenHash || !row.unsubscribeTokenHash
        || !matchesNewsletterHash(confirm, row.confirmationTokenHash)
        || !matchesNewsletterHash(unsubscribe, row.unsubscribeTokenHash)) return null;
    const confirmUrl = newsletterCapabilityUrl(origin, 'confirm', confirm);
    const unsubscribeUrl = newsletterCapabilityUrl(origin, 'unsubscribe', unsubscribe);
    const subject = 'Confirm your Admission Sathi email subscription';
    const copy = 'Someone requested optional admission email updates for this address. Confirm only if it was you. This is a verification message, not an active subscription. The confirmation link expires 72 hours after your request. If you did not request updates, ignore this message or use the opt-out link.';
    return {
        to: row.email,
        subject,
        body: `${copy}\n\nConfirm: ${confirmUrl}\nOpt out: ${unsubscribeUrl}`,
        html: renderEmailHtml({
            title: subject,
            body: copy,
            action: { label: 'Confirm email subscription', url: confirmUrl },
            secondaryAction: { label: 'Opt out of email updates', url: unsubscribeUrl },
        }),
    };
}

/** Separate atomic outbox; no generic/broadcast notification event can bypass preferences. */
export async function processNewsletterConfirmations(send: Sender, opts: { limit?: number; id?: string } = {}) {
    const counts = { processed: 0, sent: 0, failed: 0, cancelled: 0 };
    if (!(await newsletterCollectionAvailable())) return counts;
    const limit = opts.id ? 1 : Math.max(0, Math.min(25, Math.floor(opts.limit ?? 25)));
    for (let i = 0; i < limit; i++) {
        const claim = await claimNewsletterConfirmation(new Date(), opts.id);
        if (!claim) break;
        counts.processed++;
        try {
            // Read the current admin setting and pending generation immediately
            // before dispatch; unsubscribe/rotation/expiry suppresses stale work.
            const enabled = await newsletterCollectionAvailable();
            const current = enabled ? await findClaimedNewsletterConfirmation(claim) : null;
            const origin = configuredCapabilityOrigin(env.CAPABILITY_EMAIL_ORIGIN);
            const message = current && origin ? buildNewsletterConfirmation(current, env.AUTH_SECRET, origin) : null;
            if (!message) {
                await finishNewsletterConfirmation(claim, 'cancelled');
                counts.cancelled++;
                continue;
            }
            // No console adapter, fallback marketing template or user-entered URL.
            const result = await send(message);
            if (result.ok && typeof result.providerId === 'string' && result.providerId.trim() !== '' && result.providerId !== 'console') {
                await finishNewsletterConfirmation(claim, 'accepted', result.providerId);
                counts.sent++;
            } else {
                await finishNewsletterConfirmation(claim, 'failed');
                counts.failed++;
            }
        } catch {
            // Ambiguous provider acceptance is not retried automatically.
            // Never log raw email, URL, token or provider response contents.
            logger.warn('newsletter.confirmation_failed');
            await finishNewsletterConfirmation(claim, 'failed');
            counts.failed++;
        }
    }
    return counts;
}
