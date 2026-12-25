import 'server-only';
import type { FilterQuery } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { STAFF_ROLES } from '@/config/permissions';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import type { ClosureCleanupTicket } from '@/db/repositories/closure-saved-cleanup.repository';
import { AuthorizationError } from '@/lib/auth/rbac';
import {
    User,
    VerificationToken,
    type UserDoc,
    type VerificationTokenDoc,
} from '@/db/models/user.model';
import { countDocs, findLean, findOneLean } from './base.repository';

/** Projection that never includes `passwordHash`. */
const SAFE_PROJECTION = {
    name: 1,
    email: 1,
    emailVerified: 1,
    phone: 1,
    image: 1,
    roles: 1,
    status: 1,
    profile: 1,
    notificationPreferences: 1,
    consent: 1,
    lastLoginAt: 1,
    createdAt: 1,
} as const;

export async function findUserById(id: string): Promise<UserDoc | null> {
    return findOneLean<UserDoc>(User, { _id: id, isDeleted: { $ne: true } } as FilterQuery<UserDoc>, {
        projection: SAFE_PROJECTION,
    });
}

/** Includes `passwordHash` — only for the credentials provider. */
export async function findUserForAuth(email: string): Promise<UserDoc | null> {
    return findOneLean<UserDoc>(User, {
        email: email.toLowerCase(),
        isDeleted: { $ne: true },
    } as FilterQuery<UserDoc>);
}

export async function findUserByEmail(email: string): Promise<UserDoc | null> {
    return findOneLean<UserDoc>(
        User,
        { email: email.toLowerCase(), isDeleted: { $ne: true } } as FilterQuery<UserDoc>,
        { projection: SAFE_PROJECTION },
    );
}

export async function emailExists(email: string): Promise<boolean> {
    const count = await countDocs<UserDoc>(User, {
        email: email.toLowerCase(),
    } as FilterQuery<UserDoc>);
    return count > 0;
}

export async function createUser(values: Record<string, unknown>): Promise<string> {
    await connectToDatabase();
    const created = await User.create(values);
    return String(created._id);
}

export async function updateUser(id: string, values: Record<string, unknown>): Promise<void> {
    await connectToDatabase();
    await User.updateOne({ _id: id, isDeleted: { $ne: true } }, { $set: values }).exec();
}

/** A changed contact value cannot inherit the old phone verification marker. */
export async function updateUserPhone(id: string, phone: string): Promise<void> {
    await connectToDatabase();
    await User.updateOne(
        { _id: id, isDeleted: { $ne: true }, phone: { $ne: phone } },
        phone
            ? { $set: { phone, phoneVerified: null } }
            : { $unset: { phone: 1 }, $set: { phoneVerified: null } },
    ).exec();
}

/** Only fields needed by the delivery policy; deleted/disabled accounts are unavailable. */
export async function findUserContact(
    id: unknown,
): Promise<Pick<UserDoc, 'email' | 'emailVerified' | 'phone' | 'phoneVerified' | 'notificationPreferences' | 'consent'> | null> {
    try {
        await connectToDatabase();
        // A failed current-contact read must be retried by the existing worker,
        // not misclassified as an inactive account and permanently cancelled.
        return await User.findOne(
            { _id: id, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter() } as FilterQuery<UserDoc>,
            { _id: 0, email: 1, emailVerified: 1, phone: 1, phoneVerified: 1, notificationPreferences: 1, 'consent.marketingOptIn': 1 },
        ).maxTimeMS(4000).lean<Pick<UserDoc, 'email' | 'emailVerified' | 'phone' | 'phoneVerified' | 'notificationPreferences' | 'consent'>>().exec();
    } catch { throw new Error('Current account contact could not be read.'); }
}

/** Display names for a known set of ids, so admin lists avoid per-row populates. */
export async function listUserNamesByIds(
    ids: unknown[],
): Promise<Pick<UserDoc, '_id' | 'name' | 'email'>[]> {
    if (ids.length === 0) return [];
    return findLean<UserDoc>(User, { _id: { $in: ids } } as FilterQuery<UserDoc>, {
        projection: { name: 1, email: 1 },
        limit: ids.length,
    });
}

export async function countUsers(filter: FilterQuery<UserDoc> = {}): Promise<number> {
    return countDocs<UserDoc>(User, filter);
}

export async function countUsersByRole(roleKey: string): Promise<number> {
    return countDocs<UserDoc>(User, { roles: roleKey } as FilterQuery<UserDoc>);
}

export async function listStaffUsers(limit = 100): Promise<UserDoc[]> {
    return findLean<UserDoc>(
        User,
        { roles: { $ne: [] }, isDeleted: { $ne: true } } as FilterQuery<UserDoc>,
        { sort: { createdAt: -1 }, limit, projection: { name: 1, email: 1, roles: 1, status: 1 } },
    );
}

/* --------------------------- login attempt guard -------------------------- */

export async function registerFailedLogin(
    email: string,
    maxAttempts: number,
    lockMinutes: number,
): Promise<void> {
    await connectToDatabase();
    const user = await User.findOne({ email: email.toLowerCase() })
        .select('failedLoginAttempts')
        .lean<{ _id: unknown; failedLoginAttempts: number }>()
        .exec();
    if (!user) return;

    const attempts = (user.failedLoginAttempts ?? 0) + 1;
    await User.updateOne(
        { _id: user._id },
        {
            $set: {
                failedLoginAttempts: attempts,
                ...(attempts >= maxAttempts
                    ? { lockedUntil: new Date(Date.now() + lockMinutes * 60_000) }
                    : {}),
            },
        },
    ).exec();
}

export async function registerSuccessfulLogin(id: string): Promise<void> {
    await connectToDatabase();
    await User.updateOne(
        { _id: id },
        { $set: { failedLoginAttempts: 0, lockedUntil: null, lastLoginAt: new Date() } },
    ).exec();
}

/* ------------------------------ soft deletion ----------------------------- */

/**
 * Anonymises and soft-deletes an account. The row is retained so historical
 * leads and bookings keep referential integrity, but every identifier is cleared.
 */
export async function anonymiseUser(id: string): Promise<ClosureCleanupTicket> {
    await connectToDatabase();
    const closedAt = new Date();
    const result = await User.updateOne(
        {
            _id: id, status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter(),
            // The DB predicate protects against promotion between the session
            // check and the actual deletion.
            roles: { $nin: [...STAFF_ROLES] },
        },
        {
            $set: {
                name: 'Deleted user',
                email: `deleted-${id.toLowerCase()}@deleted.invalid`,
                status: 'suspended',
                roles: [],
                extraPermissions: [],
                deniedPermissions: [],
                isDeleted: true,
                deletedAt: closedAt,
                selfClosedAt: closedAt,
                selfClosureSavedCleanupAt: closedAt,
            },
            $unset: { phone: '', image: '', passwordHash: '', passwordReset: '', emailVerification: '', emailVerified: '', phoneVerified: '', profile: '', counsellorProfile: '' },
        },
    ).exec();
    if (result.matchedCount !== 1) {
        throw new AuthorizationError('Staff, inactive or changed accounts cannot be closed through self-service.');
    }
    return { ownerId: id, closedAt };
}

/* --------------------------- verification tokens -------------------------- */

export async function createVerificationToken(values: {
    identifier: string;
    token: string;
    expires: Date;
    purpose?: string;
}): Promise<void> {
    await connectToDatabase();
    await VerificationToken.create(values);
}

export async function consumeVerificationToken(
    token: string,
    purpose: NonNullable<VerificationTokenDoc['purpose']>,
): Promise<VerificationTokenDoc | null> {
    await connectToDatabase();
    // findOneAndDelete makes the token single-use even under concurrent requests.
    return VerificationToken.findOneAndDelete({ token, purpose, expires: { $gt: new Date() } })
        .lean<VerificationTokenDoc>()
        .exec();
}

export async function deleteVerificationTokensFor(identifier: string, purpose: NonNullable<VerificationTokenDoc['purpose']>): Promise<void> {
    await connectToDatabase();
    await VerificationToken.deleteMany({ identifier, purpose }).exec();
}
