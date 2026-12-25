export const OWNER_RECOVERY_PERMISSIONS = ['users.read', 'users.manage', 'roles.manage'] as const;
type Values = Record<string, unknown>;

function includes(value: unknown, member: string): boolean {
    return Array.isArray(value) && value.includes(member);
}

function normalizeEmail(value: unknown): string {
    return typeof value === 'string' ? value.trim().toLowerCase() : '';
}

export function changesLoginEmail(previous: Values, patch: Values): boolean {
    return Object.hasOwn(patch, 'email') && normalizeEmail(previous.email) !== normalizeEmail(patch.email);
}

/** Identify any existing owner write that could remove a recovery path. */
export function requiresRetainedOwner(
    previous: Values | null, patch: Values, operation: 'update' | 'delete',
): boolean {
    if (!previous || !includes(previous.roles, 'super_admin')) return false;
    if (operation === 'delete') return true;
    if (Object.hasOwn(patch, 'roles') && !includes(patch.roles, 'super_admin')) return true;
    if (Object.hasOwn(patch, 'status') && patch.status !== previous.status && patch.status !== 'active') return true;
    if (Object.hasOwn(patch, 'deniedPermissions') && OWNER_RECOVERY_PERMISSIONS.some((permission) =>
        includes(patch.deniedPermissions, permission) && !includes(previous.deniedPermissions, permission))) return true;
    return changesLoginEmail(previous, patch);
}
