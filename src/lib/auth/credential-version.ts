/** Edge-safe: only an absent legacy claim/version means zero. Malformed
 * stored versions and token claims fail closed rather than becoming zero. */
export function credentialVersion(value: unknown): number | null {
    if (value === undefined) return 0;
    return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0 ? value : null;
}
export function matchesCredentialVersion(live: unknown, claimed: unknown): boolean {
    const a = credentialVersion(live);
    const b = credentialVersion(claimed);
    return a !== null && b !== null && a === b;
}
