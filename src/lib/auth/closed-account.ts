/** Self-service closure intentionally retains the historical owner ID while
 * removing identity and credentials. It is not an admin archive/restore state. */
export function isClosedAccountTombstone(user: Record<string, unknown>): boolean {
    if (user.selfClosedAt !== undefined && user.selfClosedAt !== null) return true;
    // Exact fingerprint emitted by anonymiseUser for existing legacy rows.
    // Do not infer closure for an ordinary suspended account, an arbitrary
    // invalid-domain address, or a display name alone.
    const id = String(user._id ?? '');
    return /^[a-f0-9]{24}$/i.test(id)
        && typeof user.email === 'string'
        && user.email.toLowerCase() === `deleted-${id.toLowerCase()}@deleted.invalid`;
}
