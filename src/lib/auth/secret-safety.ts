/** Public examples/build placeholders must never sign production sessions. */
export function isUnsafeProductionAuthSecret(secret: string | undefined): boolean {
    if (!secret || secret.length < 16) return true;
    const lower = secret.toLowerCase();
    return /^(replace|change|build-time-placeholder|any-16-plus-char-placeholder|test-auth-secret|integration-test-secret|your[-_ ]|example[-_ ])/.test(lower)
        || new Set(secret).size < 8;
}
