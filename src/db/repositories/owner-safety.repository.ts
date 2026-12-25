import 'server-only';
import type { ClientSession } from 'mongoose';
import { connectToDatabase, mongoose } from '@/db/connect';
import { User } from '@/db/models/user.model';
import { AuthorizationError } from '@/lib/auth/rbac';
import { ConflictError, StaleDataError } from '@/lib/action-helpers';
import { OWNER_RECOVERY_PERMISSIONS } from '@/lib/auth/owner-safety';

/**
 * Fence a distinct recovery-capable owner in the same transaction as a risky
 * change to another owner. Reciprocal edits write both owners, so they cannot
 * both commit. A retry re-checks active membership and recovery rights.
 */
export async function withRetainedRecoveryOwner<T>(
    actorId: string,
    targetIds: readonly string[],
    operation: (session: ClientSession) => Promise<T>,
): Promise<T> {
    if (!/^[a-f0-9]{24}$/i.test(actorId) || targetIds.some((id) => id.toLowerCase() === actorId.toLowerCase())) {
        throw new AuthorizationError('Another active Super Admin must change owner recovery access.');
    }

    await connectToDatabase();
    const session = await mongoose.startSession();
    try {
        const result = await session.withTransaction(async () => {
            const retained = await User.updateOne(
                {
                    _id: actorId, roles: 'super_admin', status: 'active',
                    isDeleted: { $ne: true },
                    deniedPermissions: { $nin: [...OWNER_RECOVERY_PERMISSIONS] },
                },
                { $inc: { adminAccessRevision: 1 } },
                { session, timestamps: false },
            ).exec();
            if (retained.matchedCount !== 1) {
                throw new AuthorizationError('Another active Super Admin with full account and role recovery access must perform this change.');
            }
            return operation(session);
        });
        if (result === undefined) throw new StaleDataError('Owner access change did not complete. Reload and try again.');
        return result;
    } catch (error) {
        if (typeof error === 'object' && error !== null && 'code' in error && error.code === 20) {
            throw new ConflictError('Owner access changes require a transaction-capable MongoDB deployment.');
        }
        throw error;
    } finally {
        await session.endSession();
    }
}
