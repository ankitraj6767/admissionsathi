import 'server-only';
import type { FilterQuery } from 'mongoose';
import { connectToDatabase } from '@/db/connect';
import { User, type UserDoc, type EmailVerificationDoc } from '@/db/models/user.model';
import { isClosedAccountTombstone } from '@/lib/auth/closed-account';
import { notSelfClosedAccountFilter } from '@/lib/auth/closed-account-query';
import { credentialVersion, matchesCredentialVersion } from '@/lib/auth/credential-version';
import { prepareMailboxVerification, MAILBOX_VERIFICATION_RETRY_MS } from '@/lib/auth/mailbox-verification-proof';

/** Only active, unverified local-password accounts can request/consume
 * a proof. Existing OAuth/provider-verified accounts need no new claim. */
const activeUnverified: FilterQuery<UserDoc> = {
    status: 'active', isDeleted: { $ne: true }, ...notSelfClosedAccountFilter(),
    passwordHash: { $type: 'string', $ne: '' },
    emailVerified: null,
};
const versionGuard = (version: number): FilterQuery<UserDoc> => version === 0
    ? { $or: [{ credentialVersion: 0 }, { credentialVersion: { $exists: false } }] }
    : { credentialVersion: version };

type MailboxIdentity = Pick<UserDoc, '_id' | 'email' | 'selfClosedAt' | 'credentialVersion' | 'emailVerification'>;
type MailboxClaim = Pick<MailboxIdentity, '_id'> & { generation: string };

function currentMailbox(row: MailboxIdentity | null): row is MailboxIdentity & { emailVerification: EmailVerificationDoc } {
    return Boolean(row && !isClosedAccountTombstone({ _id: row._id, email: row.email, selfClosedAt: row.selfClosedAt }) && row.emailVerification && row.emailVerification.emailAtRequest === row.email
        && matchesCredentialVersion(row.credentialVersion, row.emailVerification.credentialVersion));
}

/** Explicitly requested by the current signed-in account. No email lookup or
 * client-supplied recipient. The single user update reserves the outbox. */
export async function reserveMailboxVerification(ownerId: string, ownerEmail: string, secret: string, now = new Date()): Promise<string | null> {
    await connectToDatabase();
    const user = await User.findOne({ ...activeUnverified, _id: ownerId, email: ownerEmail })
        .select('_id email selfClosedAt credentialVersion').lean<MailboxIdentity>().exec();
    if (!user || isClosedAccountTombstone({ _id: user._id, email: user.email, selfClosedAt: user.selfClosedAt })) return null;
    const version = credentialVersion(user.credentialVersion);
    if (version === null) return null;
    const pending = prepareMailboxVerification(secret, String(user._id), user.email, version, now);
    const result = await User.updateOne({
        ...activeUnverified, _id: user._id, email: user.email,
        $and: [
            versionGuard(version),
            { $or: [
                { emailVerification: { $exists: false } },
                { 'emailVerification.expiresAt': { $lte: now } },
                { 'emailVerification.delivery': { $in: ['failed', 'cancelled'] }, 'emailVerification.requestedAt': { $lte: new Date(now.getTime() - MAILBOX_VERIFICATION_RETRY_MS) } },
            ] },
        ],
    }, { $set: { emailVerification: pending } }).exec();
    return result.modifiedCount === 1 ? String(user._id) : null;
}

export async function claimMailboxVerification(now = new Date(), id?: string): Promise<MailboxClaim | null> {
    await connectToDatabase();
    const row = await User.findOneAndUpdate({
        ...activeUnverified, ...(id ? { _id: id } : {}),
        'emailVerification.delivery': 'queued', 'emailVerification.expiresAt': { $gt: now },
    }, { $set: { 'emailVerification.delivery': 'processing' } }, {
        new: true, sort: { 'emailVerification.requestedAt': 1, _id: 1 },
    }).select('_id +emailVerification').lean<MailboxIdentity>().exec();
    return row?.emailVerification ? { _id: row._id, generation: row.emailVerification.generation } : null;
}

export async function findClaimedMailboxVerification(claim: MailboxClaim, now = new Date()) {
    await connectToDatabase();
    const row = await User.findOne({
        ...activeUnverified, _id: claim._id, 'emailVerification.generation': claim.generation,
        'emailVerification.delivery': 'processing', 'emailVerification.expiresAt': { $gt: now },
    }).select('_id email selfClosedAt credentialVersion +emailVerification').lean<MailboxIdentity>().exec();
    return currentMailbox(row) ? row : null;
}

export async function finishMailboxVerificationDispatch(claim: MailboxClaim, outcome: 'accepted' | 'failed' | 'cancelled'): Promise<void> {
    await connectToDatabase();
    await User.updateOne({
        _id: claim._id,
        'emailVerification.generation': claim.generation,
        'emailVerification.delivery': 'processing',
    }, { $set: { 'emailVerification.delivery': outcome } }).exec();
}

/** Require both the current active signed-in owner and current single-use
 * mailbox proof. One CAS sets only the email verification marker; no account
 * credential, session, marketing consent or preference is modified. */
export async function redeemMailboxVerification(ownerId: string, ownerEmail: string, hash: string, now = new Date()): Promise<boolean> {
    await connectToDatabase();
    const row = await User.findOne({
        ...activeUnverified, _id: ownerId, email: ownerEmail,
        'emailVerification.tokenHash': hash, 'emailVerification.expiresAt': { $gt: now },
    }).select('_id email selfClosedAt credentialVersion +emailVerification').lean<MailboxIdentity>().exec();
    if (!currentMailbox(row)) return false;
    const version = credentialVersion(row.credentialVersion);
    if (version === null) return false;
    const result = await User.updateOne({
        ...activeUnverified, _id: row._id, email: ownerEmail,
        ...versionGuard(version),
        'emailVerification.tokenHash': hash, 'emailVerification.generation': row.emailVerification.generation,
        'emailVerification.emailAtRequest': ownerEmail, 'emailVerification.credentialVersion': version,
        'emailVerification.expiresAt': { $gt: new Date() },
    }, {
        $set: { emailVerified: new Date() },
        $unset: { emailVerification: 1 },
    }).exec();
    return result.modifiedCount === 1;
}
