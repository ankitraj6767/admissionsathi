import 'server-only';
import type { FilterQuery } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { User, type UserDoc, type PasswordRecoveryDoc } from '@/db/models/user.model';
import { isClosedAccountTombstone } from '@/lib/auth/closed-account';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import { credentialVersion, matchesCredentialVersion } from '@/lib/auth/credential-version';
import { preparePasswordRecovery, RESET_RETRY_MS } from '@/lib/auth/password-recovery-proof';

const activePasswordAccount: FilterQuery<UserDoc> = {
    status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter(), passwordHash: { $type: 'string', $ne: '' },
};
const versionGuard = (version: number): FilterQuery<UserDoc> => version === 0
    ? { $or: [{ credentialVersion: 0 }, { credentialVersion: { $exists: false } }] }
    : { credentialVersion: version };

type RecoveryIdentity = Pick<UserDoc, '_id' | 'email' | 'selfClosedAt' | 'emailVerified' | 'credentialVersion' | 'passwordHash' | 'passwordReset'>;
type RecoveryClaim = Pick<RecoveryIdentity, '_id'> & { generation: string };

function currentRecovery(row: RecoveryIdentity | null): row is RecoveryIdentity & { passwordReset: PasswordRecoveryDoc } {
    return Boolean(row && !isClosedAccountTombstone({ _id: row._id, email: row.email, selfClosedAt: row.selfClosedAt }) && row.passwordReset && row.passwordReset.emailAtRequest === row.email
        && matchesCredentialVersion(row.credentialVersion, row.passwordReset.credentialVersion));
}

/** Existing active local-password accounts only; unknown/disabled/SSO-only no-op. */
export async function reservePasswordReset(email: string, secret: string, now = new Date()): Promise<string | null> {
    await connectToDatabase();
    const user = await User.findOne({ ...activePasswordAccount, email: email.toLowerCase() })
        .select('_id email selfClosedAt credentialVersion').lean<RecoveryIdentity>().exec();
    if (!user || isClosedAccountTombstone({ _id: user._id, email: user.email, selfClosedAt: user.selfClosedAt })) return null;
    const version = credentialVersion(user.credentialVersion);
    if (version === null || version >= Number.MAX_SAFE_INTEGER) return null;
    const pending = preparePasswordRecovery(secret, String(user._id), user.email, version, now);
    const result = await User.updateOne({
        ...activePasswordAccount, _id: user._id, email: user.email,
        $and: [
            versionGuard(version),
            { $or: [
                { passwordReset: { $exists: false } },
                { 'passwordReset.expiresAt': { $lte: now } },
                { 'passwordReset.delivery': { $in: ['failed', 'cancelled'] }, 'passwordReset.requestedAt': { $lte: new Date(now.getTime() - RESET_RETRY_MS) } },
            ] },
        ],
    }, { $set: { passwordReset: pending } }).exec();
    return result.modifiedCount === 1 ? String(user._id) : null;
}

export async function claimPasswordReset(now = new Date(), id?: string): Promise<RecoveryClaim | null> {
    await connectToDatabase();
    const row = await User.findOneAndUpdate({
        ...activePasswordAccount, ...(id ? { _id: id } : {}),
        'passwordReset.delivery': 'queued', 'passwordReset.expiresAt': { $gt: now },
    }, { $set: { 'passwordReset.delivery': 'processing' } }, {
        new: true, sort: { 'passwordReset.requestedAt': 1, _id: 1 },
    }).select('_id +passwordReset').lean<RecoveryIdentity>().exec();
    return row?.passwordReset ? { _id: row._id, generation: row.passwordReset.generation } : null;
}

export async function findClaimedPasswordReset(claim: RecoveryClaim, now = new Date()) {
    await connectToDatabase();
    const row = await User.findOne({
        ...activePasswordAccount, _id: claim._id, 'passwordReset.generation': claim.generation,
        'passwordReset.delivery': 'processing', 'passwordReset.expiresAt': { $gt: now },
    }).select('_id email selfClosedAt credentialVersion +passwordReset').lean<RecoveryIdentity>().exec();
    return currentRecovery(row) ? row : null;
}

export async function finishPasswordResetDispatch(claim: RecoveryClaim, outcome: 'accepted' | 'failed' | 'cancelled'): Promise<void> {
    await connectToDatabase();
    await User.updateOne({
        _id: claim._id, 'passwordReset.generation': claim.generation, 'passwordReset.delivery': 'processing',
    }, { $set: { 'passwordReset.delivery': outcome } }).exec();
}

/** Token look-up is private and indexed; reject invalid tokens before expensive bcrypt. */
export async function findRedeemablePasswordReset(hash: string, now = new Date()) {
    await connectToDatabase();
    const row = await User.findOne({
        ...activePasswordAccount, 'passwordReset.tokenHash': hash, 'passwordReset.expiresAt': { $gt: now },
    }).select('_id email selfClosedAt emailVerified credentialVersion +passwordReset +passwordHash').lean<RecoveryIdentity>().exec();
    return currentRecovery(row) && row.passwordHash ? row : null;
}

/** Atomically consume the proof, change only this account's password, clear
 * login failure counters and invalidate pre-reset JWTs. No multi-doc gap. */
export async function redeemPasswordReset(row: RecoveryIdentity & { passwordReset: PasswordRecoveryDoc }, hash: string, passwordHash: string, now = new Date()): Promise<boolean> {
    const version = credentialVersion(row.credentialVersion);
    if (version === null || version >= Number.MAX_SAFE_INTEGER || !currentRecovery(row) || !row.passwordHash) return false;
    await connectToDatabase();
    const result = await User.updateOne({
        ...activePasswordAccount, _id: row._id, email: row.email, passwordHash: row.passwordHash,
        ...versionGuard(version), 'passwordReset.tokenHash': hash,
        'passwordReset.generation': row.passwordReset.generation,
        'passwordReset.emailAtRequest': row.email,
        'passwordReset.credentialVersion': version,
        'passwordReset.expiresAt': { $gt: now },
    }, {
        $set: { passwordHash, failedLoginAttempts: 0, lockedUntil: null, emailVerified: row.emailVerified ?? now },
        $inc: { credentialVersion: 1 },
        $unset: { passwordReset: 1, emailVerification: 1 },
    }).exec();
    return result.modifiedCount === 1;
}
