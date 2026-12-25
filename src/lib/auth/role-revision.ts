import { createHash } from 'node:crypto';

export interface RoleSnapshot {
    id: string;
    permissions: readonly string[];
    updatedAt?: Date | string | null;
}

export function roleRevision(role: RoleSnapshot): string {
    const timestamp = role.updatedAt ? new Date(role.updatedAt).toISOString() : null;
    return createHash('sha256').update(JSON.stringify([role.id, timestamp, role.permissions])).digest('hex');
}
