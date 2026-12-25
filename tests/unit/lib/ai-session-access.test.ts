import { describe, expect, it } from 'vitest';
import { AI_SESSION_TTL_MS, aiConversationFilter, resolveAiSession } from '@/lib/ai-session-access';

const owner = '507f1f77bcf86cd799439011';
const other = '507f1f77bcf86cd799439012';
const now = 1_800_000_000_000;

describe('assistant continuation capabilities', () => {
    it('mints a fresh server UUID and proof, continues only exact same actor and ID', () => {
        const first = resolveAiSession({ userId: owner }, now);
        const continued = resolveAiSession({ userId: owner, sessionId: first.access.sessionId, sessionProof: first.proof }, now + 1);
        expect(first.continued).toBe(false);
        expect(continued.continued).toBe(true);
        expect(continued.access).toEqual(first.access);
        expect(continued.restarted).toBe(false);
        expect(continued.proof).not.toEqual(first.proof);
        expect(aiConversationFilter(continued.access)).toEqual({
            sessionId: first.access.sessionId, ownershipVersion: 1, consentGiven: true, user: owner, anonymousId: null,
        });
    });

    it('prevents foreign accounts, guests, forged or legacy IDs from continuing', () => {
        const first = resolveAiSession({ userId: owner }, now);
        const sessionId = first.access.sessionId;
        const cases = [
            { userId: other, sessionId, sessionProof: first.proof },
            { anonymousId: 'known-tracking-id', sessionId, sessionProof: first.proof },
            { userId: owner, sessionId, sessionProof: first.proof.slice(0, -2) + '!!' },
            { userId: owner, sessionId },
            { userId: owner, sessionId: 'legacy-caller-id', sessionProof: first.proof },
            { userId: owner, sessionId: resolveAiSession({ userId: owner }, now).access.sessionId, sessionProof: first.proof },
        ];
        for (const input of cases) {
            const next = resolveAiSession(input, now);
            expect(next.continued).toBe(false);
            expect(next.restarted).toBe(true);
            expect(next.access.sessionId).not.toBe(input.sessionId);
        }
    });

    it('treats the guest tracking identifier as insufficient by itself and binds it exactly', () => {
        const first = resolveAiSession({ anonymousId: 'anon-a' }, now);
        const input = { sessionId: first.access.sessionId, sessionProof: first.proof };
        expect(resolveAiSession({ ...input, anonymousId: 'anon-a' }, now).continued).toBe(true);
        expect(resolveAiSession({ ...input, anonymousId: 'anon-b' }, now).continued).toBe(false);
        expect(resolveAiSession({ ...input, userId: owner, anonymousId: 'anon-a' }, now).continued).toBe(false);
        expect(resolveAiSession({ sessionId: input.sessionId, anonymousId: 'anon-a' }, now).continued).toBe(false);
        expect(aiConversationFilter(first.access)).toMatchObject({ user: null, anonymousId: 'anon-a', ownershipVersion: 1 });
        const noTracking = resolveAiSession({}, now);
        expect(resolveAiSession({ sessionId: noTracking.access.sessionId, sessionProof: noTracking.proof }, now).continued).toBe(true);
    });

    it('expires proofs, rejects impossible future claims and invalid authenticated IDs', () => {
        const first = resolveAiSession({}, now);
        const input = { sessionId: first.access.sessionId, sessionProof: first.proof };
        expect(resolveAiSession(input, now + AI_SESSION_TTL_MS).continued).toBe(false);
        expect(resolveAiSession(input, now - 1).continued).toBe(false);
        expect(() => resolveAiSession({ userId: 'not-an-account' }, now)).toThrow('Assistant account is invalid.');
    });
});
