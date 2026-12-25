import 'server-only';
import { createHash, createHmac, randomBytes } from 'node:crypto';
import { env } from '@/lib/env';

export const GUEST_PREDICTION_PROOF_TTL_MS = 60 * 60 * 1000;
const OBJECT_ID = /^[a-fA-F0-9]{24}$/;
const PROOF = /^[A-Za-z0-9_-]{43}$/;

export type PredictionSessionAccess =
    | { kind: 'owner'; userId: string }
    | { kind: 'guest'; proofHash: string };

export function mintGuestPredictionProof(now = Date.now()) {
    const proof = randomBytes(32).toString('base64url');
    return { proof, proofHash: hashPredictionProof(proof), expiresAt: new Date(now + GUEST_PREDICTION_PROOF_TTL_MS) };
}

export function hashPredictionProof(proof: string): string {
    return createHash('sha256').update(proof).digest('hex');
}

/** A signed-in actor must own the session. Knowing a guest proof cannot
 * override authentication, claim ownership or bypass another account. */
export function predictionSessionAccess(actorId: string | undefined, proof: string | undefined): PredictionSessionAccess | null {
    if (actorId !== undefined) return OBJECT_ID.test(actorId) ? { kind: 'owner', userId: actorId } : null;
    return proof && PROOF.test(proof) ? { kind: 'guest', proofHash: hashPredictionProof(proof) } : null;
}

export function predictionAccessFilter(sessionId: string, access: PredictionSessionAccess, now = new Date()): Record<string, unknown> {
    if (!OBJECT_ID.test(sessionId)) return { _id: null };
    const identity = access.kind === 'owner'
        ? { user: access.userId }
        : { user: { $exists: false }, guestProofHash: access.proofHash, guestProofExpiresAt: { $gt: now } };
    return { _id: sessionId, completedAt: { $exists: true }, ...identity };
}

/** Server-derived idempotency binding: callers cannot select another lead's
 * request key. Contact details are normalized and never placed in a key or log. */
export function predictionLeadCaptureKey(sessionId: string, phone: string, email?: string): string {
    const normalizedPhone = phone.replace(/\D/g, '').slice(-10);
    const normalizedEmail = (email ?? '').trim().toLowerCase();
    const digest = createHmac('sha256', env.AUTH_SECRET)
        .update(JSON.stringify(['predictor-lead-v1', sessionId, normalizedPhone, normalizedEmail])).digest('hex');
    return 'pred1_' + digest.slice(0, 48);
}
