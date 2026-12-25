import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { isUnsafeProductionAuthSecret } from '@/lib/auth/secret-safety';

export const NEWSLETTER_CONSENT_VERSION = 'newsletter-explicit-v1';
export const NEWSLETTER_RETRY_COOLDOWN_MS = 24 * 60 * 60 * 1000;
export const CONFIRMATION_VALID_MS = 3 * NEWSLETTER_RETRY_COOLDOWN_MS;
const PENDING_RETENTION_MS = 7 * NEWSLETTER_RETRY_COOLDOWN_MS;

type Purpose = 'confirm' | 'unsubscribe';
export function newsletterEmailId(email: string): string {
    // Stable across secret rotation. Never exposed through public APIs or logs.
    return createHash('sha256').update(email.trim().toLowerCase()).digest('hex');
}
export function hashNewsletterCapability(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}
export function deriveNewsletterCapability(secret: string, id: string, generation: string, purpose: Purpose): string {
    return createHmac('sha256', secret).update(JSON.stringify(['admissionsathi-newsletter-v1', id, generation, purpose])).digest('base64url');
}
export function matchesNewsletterHash(token: string, hash: string): boolean {
    if (!/^[a-f0-9]{64}$/.test(hash)) return false;
    return timingSafeEqual(Buffer.from(hashNewsletterCapability(token), 'hex'), Buffer.from(hash, 'hex'));
}
export function prepareNewsletterPending(email: string, secret: string, now: Date) {
    const id = newsletterEmailId(email);
    const generation = randomBytes(24).toString('base64url');
    return {
        _id: id,
        generation,
        confirmationTokenHash: hashNewsletterCapability(deriveNewsletterCapability(secret, id, generation, 'confirm')),
        unsubscribeTokenHash: hashNewsletterCapability(deriveNewsletterCapability(secret, id, generation, 'unsubscribe')),
        requestedAt: now,
        confirmationExpiresAt: new Date(now.getTime() + CONFIRMATION_VALID_MS),
        pendingCleanupAt: new Date(now.getTime() + PENDING_RETENTION_MS),
    };
}

/** Explicit HTTPS production origin plus a real configured adapter. No console fallback. */
export function newsletterProviderAvailable(config: {
    EMAIL_PROVIDER: string; RESEND_API_KEY?: string; EMAIL_FROM: string; AUTH_SECRET: string;
}, canonical: string): boolean {
    if (config.EMAIL_PROVIDER !== 'resend' || !config.RESEND_API_KEY?.trim() || !config.EMAIL_FROM.trim() || isUnsafeProductionAuthSecret(config.AUTH_SECRET)) return false;
    try {
        const url = new URL(canonical);
        return url.protocol === 'https:' && !url.username && !url.password && !url.search && !url.hash
            && url.pathname === '/' && url.hostname.includes('.') && !url.hostname.endsWith('.local')
            && !/^\d+\.\d+\.\d+\.\d+$/.test(url.hostname);
    } catch { return false; }
}

export function newsletterCapabilityUrl(origin: string, purpose: Purpose, token: string): string {
    // Fragment stays out of server access logs, referrers and page query telemetry.
    return new URL(`/newsletter/${purpose}#token=${token}`, origin).toString();
}
