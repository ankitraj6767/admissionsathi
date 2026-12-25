import 'server-only';
import { readLiveAccessUser, readLiveRolePermissions } from '@/db/repositories/live-access.repository';
import { resolveLiveAccess } from './live-permissions';
import type { SessionActor } from './rbac';
import { isClosedAccountTombstone } from './closed-account';
import { matchesCredentialVersion } from './credential-version';
import { logger } from '@/lib/logger';

/** No cross-request role/user cache. Caller may memoise within a render pass only. */
export async function loadLiveActor(id: string, claimedCredentialVersion?: unknown): Promise<SessionActor | null> {
    if (!/^[0-9a-f]{24}$/i.test(id)) return null;
    try {
        const user = await readLiveAccessUser(id);
        if (!user || user.status !== 'active' || user.isDeleted === true || isClosedAccountTombstone({ _id: user._id, email: user.email, selfClosedAt: user.selfClosedAt }) || String(user._id) !== id || !matchesCredentialVersion(user.credentialVersion, claimedCredentialVersion)) return null;
        const roleRows = await readLiveRolePermissions(user.roles);
        return {
            id: String(user._id),
            name: user.name,
            email: user.email,
            image: user.image ?? null,
            ...resolveLiveAccess(user.roles, user.extraPermissions, user.deniedPermissions, roleRows),
        };
    } catch {
        logger.warn('auth.live_access_unavailable');
        return null;
    }
}
