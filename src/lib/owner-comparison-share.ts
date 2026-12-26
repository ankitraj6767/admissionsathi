export const SHARE_HISTORY_PAGE_SIZE = 24;
export const SHARE_HISTORY_MAX_PAGE = 200;
export const OWNED_SHARE_DIGEST_PATTERN = /^sha256_[a-f0-9]{64}$/;
export const LEGACY_SHARE_ID_PATTERN = /^[A-Za-z0-9_-]{1,32}$/;
export const objectIdPattern = /^[a-f0-9]{24}$/i;

export function comparisonSharePage(value: unknown): number {
    return typeof value === 'string' && /^\d{1,3}$/.test(value)
        ? Math.max(1, Math.min(SHARE_HISTORY_MAX_PAGE, Number(value))) : 1;
}
export function isComparisonSharePage(value: unknown): value is number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 1 && value <= SHARE_HISTORY_MAX_PAGE;
}
export function comparisonSharePageHref(page: number): string {
    return page > 1 ? '/dashboard/comparison-shares?page=' + page : '/dashboard/comparison-shares';
}
export function exactShareExpiry(value: unknown): Date | null {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return null;
    const date = new Date(value);
    return Number.isFinite(date.getTime()) && date.toISOString() === value ? date : null;
}
export type ShareRecordStatus = 'active' | 'expired' | 'revoked' | 'legacy' | 'unconfirmed';
export type ManagedShareFacts = {
    managed?: unknown;
    legacy?: unknown;
    expiryPresent?: unknown;
    revokedPresent?: unknown;
    shareExpiresAt?: unknown;
    shareRevokedAt?: unknown;
};
export function recordedShareDate(value: unknown): string | undefined {
    if (!(value instanceof Date) || !Number.isFinite(value.getTime())) return undefined;
    const iso = value.toISOString();
    return exactShareExpiry(iso) ? iso : undefined;
}
/** Fail closed on contradictory or malformed historical records; date absence
 * on a legacy link must not be interpreted as a new expiry or active status. */
export function ownerShareStatus(row: ManagedShareFacts, now: Date): ShareRecordStatus {
    if (!Number.isFinite(now.getTime())) return 'unconfirmed';
    if (row.revokedPresent === true) return recordedShareDate(row.shareRevokedAt) ? 'revoked' : 'unconfirmed';
    if (row.revokedPresent !== false) return 'unconfirmed';
    if (row.managed === true && row.expiryPresent === true) {
        const expiresAt = recordedShareDate(row.shareExpiresAt);
        if (!expiresAt) return 'unconfirmed';
        return new Date(expiresAt) > now ? 'active' : 'expired';
    }
    return row.legacy === true && row.expiryPresent === false ? 'legacy' : 'unconfirmed';
}
