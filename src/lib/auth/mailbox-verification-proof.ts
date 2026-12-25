import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const MAILBOX_VERIFICATION_TTL_MS = 48 * 60 * 60 * 1000;
export const MAILBOX_VERIFICATION_RETRY_MS = 15 * 60 * 1000;

export function hashMailboxProof(proof: string): string {
    return createHash('sha256').update(proof).digest('hex');
}

export function deriveMailboxProof(secret: string, id: string, email: string, version: number, generation: string): string {
    // Separate domain from account recovery, newsletter and any sign-in token.
    return createHmac('sha256', secret)
        .update(JSON.stringify(['admissionsathi-mailbox-verification-v1', id, email, version, generation]))
        .digest('base64url');
}

export function prepareMailboxVerification(secret: string, id: string, email: string, version: number, now: Date) {
    const generation = randomBytes(24).toString('base64url');
    return {
        generation, emailAtRequest: email, credentialVersion: version,
        tokenHash: hashMailboxProof(deriveMailboxProof(secret, id, email, version, generation)),
        requestedAt: now,
        expiresAt: new Date(now.getTime() + MAILBOX_VERIFICATION_TTL_MS),
        delivery: 'queued' as const,
    };
}

export function matchesMailboxProof(proof: string, hash: string): boolean {
    return /^[a-f0-9]{64}$/.test(hash) && timingSafeEqual(Buffer.from(hashMailboxProof(proof), 'hex'), Buffer.from(hash, 'hex'));
}

export function mailboxVerificationUrl(origin: string, token: string): string {
    return new URL(`/verify-email#token=${token}`, origin).toString();
}
