import 'server-only';
import { connectToDatabase } from '@/db/connect';
import { User } from '@/db/models/user.model';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import { Role } from '@/db/models/role.model';
import { knownRoleKeys, type LiveRolePermissionRow } from '@/lib/auth/live-permissions';

export interface LiveAccessUser {
    _id: unknown;
    name: string;
    email: string;
    image?: string | null;
    roles: unknown;
    extraPermissions?: unknown;
    deniedPermissions?: unknown;
    status: string;
    isDeleted?: boolean;
    credentialVersion?: number;
    selfClosedAt?: Date;
}

/** Indexed lookup; never use a forgiving public-data fallback for authorization. */
export async function readLiveAccessUser(id: string): Promise<LiveAccessUser | null> {
    if (!/^[0-9a-f]{24}$/i.test(id)) return null;
    await connectToDatabase();
    return User.findOne({ _id: id, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() })
        .select({ _id: 1, name: 1, email: 1, image: 1, roles: 1, extraPermissions: 1, deniedPermissions: 1, status: 1, isDeleted: 1, credentialVersion: 1, selfClosedAt: 1 })
        .maxTimeMS(4000)
        .lean<LiveAccessUser>()
        .exec();
}

/** Bounded by known system roles, never a collection scan of accounts. */
export async function readLiveRolePermissions(rawKeys: unknown): Promise<LiveRolePermissionRow[]> {
    const keys = knownRoleKeys(rawKeys).filter((key) => key !== 'student' && key !== 'super_admin');
    if (!keys.length) return [];
    await connectToDatabase();
    return Role.find({ key: { $in: keys } })
        .select({ _id: 0, key: 1, permissions: 1 })
        .limit(keys.length)
        .maxTimeMS(4000)
        .lean<LiveRolePermissionRow[]>()
        .exec();
}
