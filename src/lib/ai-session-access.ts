import 'server-only';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import { env } from '@/lib/env';

export const AI_CONVERSATION_OWNERSHIP_VERSION = 1;
export const AI_SESSION_TTL_MS = 24 * 60 * 60 * 1000;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const OBJECT_ID = /^[a-f0-9]{24}$/i;
const PROOF = /^(\d{13})\.([A-Za-z0-9_-]{43})$/;

export type AiConversationOwner =
    | { kind: 'account'; userId: string }
    | { kind: 'guest'; anonymousId: string | null };
export interface AiConversationAccess {
    sessionId: string;
    owner: AiConversationOwner;
}
interface SessionResolution {
    access: AiConversationAccess;
    proof: string;
    continued: boolean;
    restarted: boolean;
}

/** The telemetry identifier is not an authentication secret. A guest can
 * continue only with a server-signed capability bound to this exact identity
 * and server-issued session. Account actors cannot use a guest capability. */
function ownerFor(userId: string | undefined, anonymousId: string | undefined): AiConversationOwner {
    if (userId !== undefined) {
        if (!OBJECT_ID.test(userId)) throw new Error('Assistant account is invalid.');
        return { kind: 'account', userId: userId.toLowerCase() };
    }
    return { kind: 'guest', anonymousId: anonymousId?.trim().slice(0, 80) || null };
}

function signature(access: AiConversationAccess, expires: string): string {
    const owner = access.owner;
    return createHmac('sha256', env.AUTH_SECRET).update(JSON.stringify([
        'admissionsathi-ai-session-v1', access.sessionId, owner.kind,
        owner.kind === 'account' ? owner.userId : owner.anonymousId, expires,
    ])).digest('base64url');
}

function proves(access: AiConversationAccess, proof: string | undefined, now: number): boolean {
    if (!UUID.test(access.sessionId) || !proof) return false;
    const match = PROOF.exec(proof);
    if (!match) return false;
    const expires = Number(match[1]);
    if (!Number.isSafeInteger(expires) || expires <= now || expires > now + AI_SESSION_TTL_MS) return false;
    return timingSafeEqual(Buffer.from(match[2]), Buffer.from(signature(access, match[1])));
}

/** Missing/legacy/expired/cross-actor claims start a fresh thread. They never
 * authorize a read, append, claim or ownership change on the supplied ID. */
export function resolveAiSession(input: {
    sessionId?: string;
    sessionProof?: string;
    userId?: string;
    anonymousId?: string;
}, now = Date.now()): SessionResolution {
    const owner = ownerFor(input.userId, input.anonymousId);
    const requested = input.sessionId ? { sessionId: input.sessionId, owner } : null;
    const continued = Boolean(requested && proves(requested, input.sessionProof, now));
    const access = continued && requested ? requested : { sessionId: randomUUID(), owner };
    const expiry = String(now + AI_SESSION_TTL_MS);
    return {
        access,
        proof: `${expiry}.${signature(access, expiry)}`,
        continued,
        restarted: Boolean(input.sessionId || input.sessionProof) && !continued,
    };
}

/** Scoped database filter. The version is required even for legacy rows
 * whose recorded actor matches; legacy ownership is not retroactively trusted. */
export function aiConversationFilter(access: AiConversationAccess) {
    const identity = access.owner.kind === 'account'
        ? { user: access.owner.userId, anonymousId: null }
        : { user: null, anonymousId: access.owner.anonymousId };
    return { sessionId: access.sessionId, ownershipVersion: AI_CONVERSATION_OWNERSHIP_VERSION, consentGiven: true, ...identity };
}
