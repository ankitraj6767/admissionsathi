import { describe, expect, it } from 'vitest';
import { GUEST_PREDICTION_PROOF_TTL_MS, hashPredictionProof, mintGuestPredictionProof, predictionAccessFilter, predictionLeadCaptureKey, predictionSessionAccess } from '@/lib/prediction-session-access';
const sessionId = '507f1f77bcf86cd799439011';
const ownerId = '507f1f77bcf86cd799439012';
describe('prediction session capability', () => {
    it('mints independent 256-bit guest proofs and only exposes their hash in DB filters', () => {
        const now = new Date('2026-12-26T00:00:00Z');
        const issued = mintGuestPredictionProof(now.getTime());
        expect(issued.proof).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(issued.proof).not.toBe(mintGuestPredictionProof(now.getTime()).proof);
        expect(issued.proofHash).toBe(hashPredictionProof(issued.proof));
        expect(issued.expiresAt.getTime() - now.getTime()).toBe(GUEST_PREDICTION_PROOF_TTL_MS);
        const access = predictionSessionAccess(undefined, issued.proof)!;
        const filter = predictionAccessFilter(sessionId, access, now);
        expect(filter).toMatchObject({ _id: sessionId, user: { $exists: false }, guestProofHash: issued.proofHash, guestProofExpiresAt: { $gt: now }, completedAt: { $exists: true } });
        expect(JSON.stringify(filter)).not.toContain(issued.proof);
    });
    it('requires an actual proof for a legacy guest and owner alone for signed-in access', () => {
        expect(predictionSessionAccess(undefined, undefined)).toBeNull();
        expect(predictionSessionAccess(undefined, 'guess')).toBeNull();
        const guest = mintGuestPredictionProof();
        const access = predictionSessionAccess(ownerId, guest.proof)!;
        expect(access).toEqual({ kind: 'owner', userId: ownerId });
        expect(predictionAccessFilter(sessionId, access)).toEqual({ _id: sessionId, completedAt: { $exists: true }, user: ownerId });
        expect(predictionAccessFilter('invalid', access)).toEqual({ _id: null });
    });
    it('binds equivalent contacts and a session to a stable non-PII server key', () => {
        const key = predictionLeadCaptureKey(sessionId, '9876543210', 'student@example.com');
        expect(key).toBe(predictionLeadCaptureKey(sessionId, '+91 9876543210', ' Student@Example.com '));
        expect(key).not.toBe(predictionLeadCaptureKey(sessionId, '9876543211', 'student@example.com'));
        expect(key).not.toBe(predictionLeadCaptureKey(ownerId, '9876543210', 'student@example.com'));
        expect(key).toMatch(/^pred1_[a-f0-9]{48}$/);
        expect(key).not.toContain('student');
        expect(key).not.toContain('9876543210');
    });
});
