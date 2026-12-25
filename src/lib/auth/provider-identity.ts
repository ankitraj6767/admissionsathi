/** Provider identity must be the exact currently verified Google mailbox,
 * not just the account email returned by an arbitrary profile. */
export function verifiedGoogleMailbox(provider: unknown, profile: unknown, email: unknown): email is string {
    if (provider !== 'google' || typeof email !== 'string' || !profile || typeof profile !== 'object') return false;
    const claims = profile as { email?: unknown; email_verified?: unknown };
    return claims.email_verified === true && typeof claims.email === 'string'
        && claims.email.trim().toLowerCase() === email.trim().toLowerCase();
}

/** Local credentials cannot be silently linked to an unproven mailbox.
 * Existing provider-only accounts can prove the email with the provider again. */
export function canLinkVerifiedGoogleMailbox(existing: { passwordHash?: string; emailVerified?: Date | null }): boolean {
    if (!existing.passwordHash) return true;
    return existing.emailVerified instanceof Date && Number.isFinite(existing.emailVerified.getTime());
}
