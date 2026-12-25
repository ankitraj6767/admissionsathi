import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { User } from '@/db/models/user.model';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { updateResourceDoc } from '@/services/admin/crud.service';
import { resolvePermissions } from '@/lib/auth/rbac';
import {
    reserveMailboxVerification, claimMailboxVerification, findClaimedMailboxVerification,
    finishMailboxVerificationDispatch, redeemMailboxVerification,
} from '@/db/repositories/mailbox-verification.repository';
import { reservePasswordReset, findRedeemablePasswordReset, redeemPasswordReset } from '@/db/repositories/password-recovery.repository';
import { deriveMailboxProof, hashMailboxProof } from '@/lib/auth/mailbox-verification-proof';
import { deriveResetProof, hashResetProof } from '@/lib/auth/password-recovery-proof';
import { findUserContact } from '@/db/repositories/user.repository';

const secret = 'synthetic-mailbox-integration-key-abc123XYZ';
const email = 'student@example.invalid';
async function seed(overrides: Record<string, unknown> = {}) {
    return User.create({
        email, name: 'Student', status: 'active', roles: ['student'], passwordHash: 'synthetic-old-password-hash',
        notificationPreferences: { channels: ['in_app'], examAlerts: false, admissionAlerts: false, savedCollegeUpdates: false, marketing: false },
        consent: { marketingOptIn: false, dataProcessing: true }, ...overrides,
    });
}
async function privateRow(id: string) {
    return User.findById(id).select('+emailVerification +passwordReset +passwordHash').lean().exec();
}
function proofFor(id: string, row: NonNullable<Awaited<ReturnType<typeof privateRow>>>) {
    const proof = row.emailVerification!;
    return hashMailboxProof(deriveMailboxProof(secret, id, row.email, proof.credentialVersion, proof.generation));
}

describe('mailbox verification persistence (ephemeral Mongo only)', () => {
    it('has one atomic reservation/claim, private default projection, and one owner-bound redemption without changing credentials or consent', async () => {
        const user = await seed({ credentialVersion: 2 });
        const id = String(user._id);
        const reserves = await Promise.all([reserveMailboxVerification(id, email, secret), reserveMailboxVerification(id, email, secret)]);
        expect(reserves.filter(Boolean)).toEqual([id]);
        expect(await reserveMailboxVerification(id, 'wrong@example.invalid', secret)).toBeNull();
        expect(await reserveMailboxVerification(String(new Types.ObjectId()), email, secret)).toBeNull();
        const normal = await User.findById(id).lean().exec();
        expect(normal).not.toHaveProperty('emailVerification');
        expect(normal).not.toHaveProperty('passwordHash');
        const claims = await Promise.all([claimMailboxVerification(new Date(), id), claimMailboxVerification(new Date(), id)]);
        expect(claims.filter(Boolean)).toHaveLength(1);
        const claim = claims.find(Boolean)!;
        expect((await findClaimedMailboxVerification(claim))?.email).toBe(email);
        await finishMailboxVerificationDispatch(claim, 'accepted');
        const previous = (await privateRow(id))!;
        expect(previous.emailVerified).toBeNull();
        const hash = proofFor(id, previous);
        expect(await redeemMailboxVerification(String(new Types.ObjectId()), email, hash)).toBe(false);
        expect(await redeemMailboxVerification(id, 'wrong@example.invalid', hash)).toBe(false);
        const redeemed = await Promise.all([redeemMailboxVerification(id, email, hash), redeemMailboxVerification(id, email, hash)]);
        expect(redeemed.filter(Boolean)).toHaveLength(1);
        const after = await privateRow(id);
        expect(after?.emailVerified).toBeInstanceOf(Date);
        expect(after?.emailVerification).toBeUndefined();
        expect(after?.passwordHash).toBe(previous.passwordHash);
        expect(after?.credentialVersion).toBe(2);
        expect(after?.notificationPreferences).toEqual(previous.notificationPreferences);
        expect(after?.consent).toEqual(previous.consent);
        expect((await findUserContact(id))?.emailVerified).toBeInstanceOf(Date);
        expect(await redeemMailboxVerification(id, email, hash)).toBe(false);
        expect(await reserveMailboxVerification(id, email, secret)).toBeNull();
    });
    it('rejects expired, inactive, reassigned, changed-version and nonlocal account proofs', async () => {
        const user = await seed();
        const id = String(user._id);
        await reserveMailboxVerification(id, email, secret, new Date(Date.now() - 3 * 86400000));
        const expired = (await privateRow(id))!;
        expect(await redeemMailboxVerification(id, email, proofFor(id, expired))).toBe(false);
        await reserveMailboxVerification(id, email, secret);
        const live = (await privateRow(id))!;
        const hash = proofFor(id, live);
        await User.updateOne({ _id: id }, { $set: { status: 'suspended' } }).exec();
        expect(await redeemMailboxVerification(id, email, hash)).toBe(false);
        expect(await claimMailboxVerification(new Date(), id)).toBeNull();
        await User.updateOne({ _id: id }, { $set: { status: 'active', credentialVersion: 1 } }).exec();
        expect(await redeemMailboxVerification(id, email, hash)).toBe(false);
        await User.updateOne({ _id: id }, { $unset: { passwordHash: 1, emailVerification: 1 } }).exec();
        expect(await reserveMailboxVerification(id, email, secret)).toBeNull();
    });
    it('clears pending mailbox proof on authorized administrative email change and does not verify the new email', async () => {
        const user = await seed();
        const id = String(user._id);
        await reserveMailboxVerification(id, email, secret);
        const hash = proofFor(id, (await privateRow(id))!);
        const staff = { id: String(new Types.ObjectId()), name: 'Authorized owner', email: 'admin@example.invalid', roles: ['super_admin'], permissions: resolvePermissions(['super_admin']) };
        await updateResourceDoc(ADMIN_RESOURCES.users, id, { name: 'Student', email: 'new@example.invalid', roles: ['student'], status: 'active' }, staff);
        const after = await privateRow(id);
        expect(after?.email).toBe('new@example.invalid');
        expect(after?.emailVerified).toBeNull();
        expect(after?.emailVerification).toBeUndefined();
        expect(after?.credentialVersion).toBe(1);
        expect(await redeemMailboxVerification(id, email, hash)).toBe(false);
        expect(await redeemMailboxVerification(id, 'new@example.invalid', hash)).toBe(false);
    });
    it('reset and mailbox proofs are isolated; successful reset invalidates pending mailbox proof', async () => {
        const user = await seed();
        const id = String(user._id);
        await reserveMailboxVerification(id, email, secret);
        await reservePasswordReset(email, secret);
        const previous = (await privateRow(id))!;
        const mailboxHash = proofFor(id, previous);
        const reset = previous.passwordReset!;
        const resetHash = hashResetProof(deriveResetProof(secret, id, email, reset.credentialVersion, reset.generation));
        expect(await findRedeemablePasswordReset(mailboxHash)).toBeNull();
        expect(await redeemMailboxVerification(id, email, resetHash)).toBe(false);
        expect(await redeemPasswordReset((await findRedeemablePasswordReset(resetHash))!, resetHash, 'new-synthetic-hash')).toBe(true);
        expect((await privateRow(id))?.emailVerification).toBeUndefined();
        expect(await redeemMailboxVerification(id, email, mailboxHash)).toBe(false);
    });
});
