import { PERMISSIONS, ROLES, isStaffRole, type Permission } from '@/config/permissions';

export interface LiveRolePermissionRow {
    key: string;
    permissions: unknown;
}

const knownPermissions = new Set<string>(PERMISSIONS);
const knownRoles = new Set<string>(ROLES);

export function knownRoleKeys(value: unknown): string[] {
    return Array.isArray(value)
        ? [...new Set(value.filter((role): role is string => typeof role === 'string' && knownRoles.has(role)))]
        : [];
}

function permissionKeys(value: unknown): Permission[] {
    return Array.isArray(value)
        ? value.filter((key): key is Permission => typeof key === 'string' && knownPermissions.has(key))
        : [];
}

/** Stored definitions are authoritative; missing definitions cannot restore defaults. */
export function resolveLiveAccess(
    rawRoles: unknown, extras: unknown, denied: unknown, rows: readonly LiveRolePermissionRow[],
): { roles: string[]; permissions: Permission[] } {
    const roleMap = new Map(rows.map((row) => [row.key, row.permissions]));
    const roles = knownRoleKeys(rawRoles).filter((role) => role === 'student' || role === 'super_admin' || roleMap.has(role));
    if (!roles.some(isStaffRole)) return { roles: ['student'], permissions: [] };

    const permissions = new Set<Permission>();
    for (const role of roles) {
        if (role === 'super_admin') PERMISSIONS.forEach((key) => permissions.add(key));
        else if (role !== 'student') permissionKeys(roleMap.get(role)).forEach((key) => permissions.add(key));
    }
    permissionKeys(extras).forEach((key) => permissions.add(key));
    permissionKeys(denied).forEach((key) => permissions.delete(key));
    return { roles, permissions: [...permissions] };
}
