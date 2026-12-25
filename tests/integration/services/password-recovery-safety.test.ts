import { Types } from 'mongoose';
import { describe, expect, it } from 'vitest';
import { User } from '@/db/models/user.model';
import { deriveResetProof, hashResetProof } from '@/lib/auth/password-recovery-proof';
import {
    reservePasswordReset, claimPasswordReset, findClaimedPasswordReset,
    findRedeemablePasswordReset, redeemPasswordReset,
} from '@/db/repositories/password-recovery.repository';
import { readLiveAccessUser } from '@/db/repositories/live-access.repository';
import { matchesCredentialVersion } from '@/lib/auth/credential-version';
import { updateResourceDoc } from '@/services/admin/crud.service';
import { ADMIN_RESOURCES } from '@/config/admin-resources';
import { resolvePermissions } from '@/lib/auth/rbac';

const secret = 'synthetic-integration-recovery-key-abc123XYZ';
const email = 'student@example.invalid';
async function seedUser(overrides: Record<string, unknown> = {}) {
    return User.create({ name: 'Student', email, passwordHash: 'synthetic-old-hash', roles: ['student'], status: 'active', ...overrides });
}
async function recoveryRow(id: string) {
    return User.findById(id).select('+passwordReset +passwordHash').lean().exec();
}
async function requested(id: string) {
    const row = (await recoveryRow(id))!;
    const reset = row.passwordReset!;
    const token = deriveResetProof(secret, id, row.email, reset.credentialVersion, reset.generation);
    return { token, hash: hashResetProof(token) };
}

describe('real Mongo account recovery guards', () => {
    it('reserves exactly one private token and one provider claim across concurrent requests', async () => {
        const user = await seedUser();
        const id = String(user._id);
        const attempts = await Promise.all([reservePasswordReset(email, secret), reservePasswordReset(email, secret)]);
        expect(attempts.filter(Boolean)).toEqual([id]);
        const ordinary = await User.findById(id).lean();
        expect(ordinary).not.toHaveProperty('passwordReset');
        expect(ordinary).not.toHaveProperty('passwordHash');
        const claims = await Promise.all([claimPasswordReset(new Date(), id), claimPasswordReset(new Date(), id)]);
        expect(claims.filter(Boolean)).toHaveLength(1);
        expect((await findClaimedPasswordReset(claims.find(Boolean)!))?.email).toBe(email);
        expect(await reservePasswordReset(email, secret)).toBeNull();
    });
    it('consumes atomically and invalidates old and legacy JWT versions; exactly one reset succeeds', async () => {
        const user = await seedUser({ failedLoginAttempts: 4, lockedUntil: new Date(Date.now() + 100000) });
        const id = String(user._id);
        await reservePasswordReset(email, secret);
        const { hash } = await requested(id);
        const snapshot = (await findRedeemablePasswordReset(hash))!;
        const outcomes = await Promise.all([
            redeemPasswordReset(snapshot, hash, 'synthetic-new-hash-one'),
            redeemPasswordReset(snapshot, hash, 'synthetic-new-hash-two'),
        ]);
        expect(outcomes.filter(Boolean)).toHaveLength(1);
        const live = await readLiveAccessUser(id);
        expect(live?.credentialVersion).toBe(1);
        expect(matchesCredentialVersion(live?.credentialVersion, undefined)).toBe(false);
        expect(matchesCredentialVersion(live?.credentialVersion, 1)).toBe(true);
        const stored = await recoveryRow(id);
        expect(stored?.passwordHash).toBe(outcomes[0] ? 'synthetic-new-hash-one' : 'synthetic-new-hash-two');
        expect(stored?.emailVerified).toBeInstanceOf(Date);
        expect(stored?.lockedUntil).toBeNull();
        expect(stored?.failedLoginAttempts).toBe(0);
        expect(stored?.passwordReset).toBeUndefined();
        expect(await findRedeemablePasswordReset(hash)).toBeNull();
    });
    it('refuses expired, suspended and OAuth-only recovery, and never mutates them', async () => {
        const user = await seedUser();
        const id = String(user._id);
        await reservePasswordReset(email, secret, new Date(Date.now() - 2 * 3_600_000));
        const { hash } = await requested(id);
        expect(await findRedeemablePasswordReset(hash)).toBeNull();
        await User.updateOne({ _id: id }, { $set: { status: 'suspended' } }).exec();
        expect(await reservePasswordReset(email, secret)).toBeNull();
        expect(await claimPasswordReset(new Date(), id)).toBeNull();
        await User.updateOne({ _id: id }, { $set: { status: 'active' }, $unset: { passwordHash: 1 } }).exec();
        expect(await reservePasswordReset(email, secret)).toBeNull();
    });
    it('admin contact change atomically clears verification and recovery, invalidates old sessions, and retains password', async () => {
        const user = await seedUser({ phone: '9999999999', emailVerified: new Date(), phoneVerified: new Date() });
        const id = String(user._id);
        await reservePasswordReset(email, secret);
        const { hash } = await requested(id);
        const snapshot = (await findRedeemablePasswordReset(hash))!;
        const owner = { id: String(new Types.ObjectId()), name: 'Authorized staff', email: 'owner@example.invalid', roles: ['super_admin'], permissions: resolvePermissions(['super_admin']) };
        await updateResourceDoc(ADMIN_RESOURCES.users, id, { name: 'Student', email: 'changed@example.invalid', phone: '9888888888', roles: ['student'], status: 'active' }, owner);
        const stored = await recoveryRow(id);
        expect(stored?.email).toBe('changed@example.invalid');
        expect(stored?.emailVerified).toBeNull();
        expect(stored?.phoneVerified).toBeNull();
        expect(stored?.credentialVersion).toBe(1);
        expect(stored?.passwordHash).toBe('synthetic-old-hash');
        expect(stored?.passwordReset).toBeUndefined();
        expect(await redeemPasswordReset(snapshot, hash, 'synthetic-stale-password')).toBe(false);
    });
});
