import 'server-only';
import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

export const RESET_EXPIRY_MS = 60 * 60 * 1000;
export const RESET_RETRY_MS = 5 * 60 * 1000;

export function hashResetProof(token: string): string {
    return createHash('sha256').update(token).digest('hex');
}

export function deriveResetProof(secret: string, id: string, email: string, version: number, generation: string): string {
    return createHmac('sha256', secret).update(JSON.stringify(['admissionsathi-password-recovery-v1', id, email, version, generation])).digest('base64url');
}

export function preparePasswordRecovery(secret: string, id: string, email: string, version: number, now: Date) {
    const generation = randomBytes(24).toString('base64url');
    return {
        generation, emailAtRequest: email, credentialVersion: version,
        tokenHash: hashResetProof(deriveResetProof(secret, id, email, version, generation)),
        requestedAt: now,
        expiresAt: new Date(now.getTime() + RESET_EXPIRY_MS),
        delivery: 'queued' as const,
    };
}

export function matchesResetProof(token: string, hash: string): boolean {
    return /^[a-f0-9]{64}$/.test(hash) && timingSafeEqual(Buffer.from(hashResetProof(token), 'hex'), Buffer.from(hash, 'hex'));
}

export function resetProofUrl(origin: string, proof: string): string {
    return new URL(`/reset-password#token=${proof}`, origin).toString();
}
