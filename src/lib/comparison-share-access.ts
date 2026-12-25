import 'server-only';
import { createHash, randomBytes } from 'node:crypto';

export const COMPARISON_SHARE_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const READ_TOKEN = /^c1_[A-Za-z0-9_-]{43}$/;
const REVOKE_TOKEN = /^r1_[A-Za-z0-9_-]{43}$/;
const LEGACY_TOKEN = /^[a-zA-Z0-9_-]{1,32}$/;
const ACCOUNT_ID = /^[a-f0-9]{24}$/i;
const SLUG = /^[a-z0-9][a-z0-9-]{0,139}$/;
const digest = (domain: string, token: string) => createHash('sha256').update(domain + '\0' + token).digest('hex');

export interface ComparisonShareLookup {
    storedId: string;
    kind: 'v1' | 'legacy';
}
export function lookupComparisonShare(token: unknown): ComparisonShareLookup | null {
    if (typeof token !== 'string' || /\s/.test(token)) return null;
    if (READ_TOKEN.test(token)) return { kind: 'v1', storedId: 'sha256_' + digest('comparison-share-read-v1', token) };
    // Historical short links used a public opaque identifier. They remain
    // read-only-compatible, with no retroactive ownership or expiry invention.
    if (LEGACY_TOKEN.test(token) && !/[\s]/.test(token)) return { kind: 'legacy', storedId: token };
    return null;
}

export function mintComparisonShare(userId?: string, now = new Date()) {
    if (userId !== undefined && !ACCOUNT_ID.test(userId)) throw new Error('Invalid comparison account.');
    const shareId = 'c1_' + randomBytes(32).toString('base64url');
    const lookup = lookupComparisonShare(shareId)!;
    const expiresAt = new Date(now.getTime() + COMPARISON_SHARE_TTL_MS);
    const revocationProof = userId ? undefined : 'r1_' + randomBytes(32).toString('base64url');
    return {
        shareId, expiresAt, revocationProof,
        storedId: lookup.storedId,
        guestRevocationHash: revocationProof ? digest('comparison-share-revoke-v1', revocationProof) : undefined,
    };
}

/** Exact public slug values only; no arbitrary row contents, comma expansion,
 * record IDs, URLs or normalization of malformed persisted selections. */
export function publicComparisonShareSlugs(value: unknown): string[] {
    if (!Array.isArray(value)) return [];
    const seen = new Set<string>();
    for (const slug of value.slice(0, 4)) {
        if (typeof slug === 'string' && SLUG.test(slug) && !/\s/.test(slug)) seen.add(slug);
    }
    return [...seen];
}

export function validComparisonShareSelection(value: unknown): string[] | null {
    if (!Array.isArray(value) || value.length < 2 || value.length > 4) return null;
    const slugs = publicComparisonShareSlugs(value);
    return slugs.length === value.length ? slugs : null;
}

export function activeComparisonShareFilter(lookup: ComparisonShareLookup, now = new Date()) {
    return lookup.kind === 'v1'
        ? { shareId: lookup.storedId, shareRevokedAt: { $exists: false }, shareExpiresAt: { $gt: now } }
        : { shareId: lookup.storedId, shareRevokedAt: { $exists: false }, shareExpiresAt: { $exists: false } };
}

export function comparisonShareRevocationFilter(input: {
    token: string;
    userId?: string;
    guestProof?: string;
}, now = new Date()) {
    const lookup = lookupComparisonShare(input.token);
    if (!lookup || lookup.kind !== 'v1') return null;
    const active = activeComparisonShareFilter(lookup, now);
    if (input.userId !== undefined) {
        // A live account actor can never borrow a guest revocation capability.
        return ACCOUNT_ID.test(input.userId) ? { ...active, user: input.userId, guestRevocationHash: { $exists: false } } : null;
    }
    if (!input.guestProof || /\s/.test(input.guestProof) || !REVOKE_TOKEN.test(input.guestProof)) return null;
    return { ...active, user: null, guestRevocationHash: digest('comparison-share-revoke-v1', input.guestProof) };
}
