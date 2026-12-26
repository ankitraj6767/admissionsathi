import { publicArtifactOrigin } from '@/lib/public-artifact-origin';
import { exactShareExpiry } from '@/lib/owner-comparison-share';

const publicSlug = /^[a-z0-9][a-z0-9-]{0,139}$/;
const publicCapability = /^c1_[A-Za-z0-9_-]{43}$/;

/** Unlike directory search normalization, explicit creation accepts only
 * exact, distinct, currently rendered public college identities. */
export function reviewedComparisonSlugs(value: unknown): string[] | null {
    if (!Array.isArray(value) || value.length < 2 || value.length > 4
        || Array.from(value).some(slug => typeof slug !== 'string' || !publicSlug.test(slug))
        || new Set(value).size !== value.length) return null;
    return [...value];
}

export function ownerShareLoginHref(slugs: unknown): string {
    const selected = reviewedComparisonSlugs(slugs);
    const path = '/compare-colleges' + (selected ? '?colleges=' + selected.map(encodeURIComponent).join(',') : '');
    return '/login?callbackUrl=' + encodeURIComponent(path);
}

/** Browser-only display of a fresh account-owned link. No raw guest proof or
 * prior URL query/path/referrer is accepted. */
export function freshOwnerComparisonUrl(origin: unknown, receipt: unknown): { url: string; expiresAt: string } | null {
    if (!receipt || typeof receipt !== 'object' || Array.isArray(receipt)) return null;
    const item = receipt as Record<string, unknown>;
    const root = publicArtifactOrigin(origin);
    if (!root || typeof item.shareId !== 'string' || !publicCapability.test(item.shareId)
        || item.revocationProof !== undefined || typeof item.expiresAt !== 'string' || !exactShareExpiry(item.expiresAt)) return null;
    return { url: root + '/compare-colleges?share=' + item.shareId, expiresAt: item.expiresAt };
}
