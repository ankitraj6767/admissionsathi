import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { NextAuthConfig } from 'next-auth';
import type { JWT } from 'next-auth/jwt';

const mocks = vi.hoisted(() => ({
    config: null as NextAuthConfig | null,
    live: vi.fn(), roles: vi.fn(), find: vi.fn(), select: vi.fn(), exec: vi.fn(), update: vi.fn(),
    create: vi.fn(), verify: vi.fn(),
}));
vi.mock('next-auth', () => ({ default: (config: NextAuthConfig) => { mocks.config = config; return { auth: vi.fn(), handlers: {}, signIn: vi.fn(), signOut: vi.fn() }; } }));
vi.mock('next-auth/providers/credentials', () => ({ default: (config: unknown) => config }));
vi.mock('next-auth/providers/google', () => ({ default: (config: unknown) => config }));
vi.mock('@/db/connect', () => ({ connectToDatabase: vi.fn() }));
vi.mock('@/db/models/user.model', () => ({ User: { findOne: mocks.find, updateOne: mocks.update, create: mocks.create } }));
vi.mock('@/db/repositories/live-access.repository', () => ({ readLiveAccessUser: mocks.live, readLiveRolePermissions: mocks.roles }));
vi.mock('@/lib/auth/password', () => ({ verifyPassword: mocks.verify }));
import '@/lib/auth/index';
import { credentialVersion, matchesCredentialVersion } from '@/lib/auth/credential-version';
import { verifiedGoogleMailbox, canLinkVerifiedGoogleMailbox } from '@/lib/auth/provider-identity';

const cfg = mocks.config!;
const id = '6a647bb04a9a6303e5d22078';
const email = 'student@example.invalid';
const row = { _id: id, email, name: 'Student', roles: ['student'], status: 'active', isDeleted: false, credentialVersion: 2 };
const credentials = cfg.providers.find(provider => typeof provider === 'object' && 'authorize' in provider) as unknown as { authorize: (input: unknown) => Promise<unknown> };
const jwt = (token: JWT, user?: unknown) => cfg.callbacks!.jwt!({ token, user } as never);
const signInGoogle = (user: Record<string, unknown>, profile: Record<string, unknown>) => cfg.callbacks!.signIn!({ user, profile, account: { provider: 'google' } } as never);

beforeEach(() => {
    vi.resetAllMocks();
    mocks.live.mockResolvedValue(row);
    mocks.roles.mockResolvedValue([]);
    mocks.find.mockReturnValue({ select: mocks.select });
    mocks.select.mockReturnValue({ exec: mocks.exec });
    mocks.update.mockResolvedValue({ matchedCount: 1 });
    mocks.exec.mockResolvedValue({ ...row, passwordHash: 'old-hash', emailVerified: new Date() });
    mocks.verify.mockResolvedValue(true);
});

describe('credential versions and live Auth.js revocation', () => {
    it('accepts legacy absent claims only on an unmodified version-zero account', async () => {
        expect(credentialVersion(undefined)).toBe(0);
        expect(matchesCredentialVersion(undefined, undefined)).toBe(true);
        for (const malformed of [null, '0', -1, NaN, 1.5]) expect(matchesCredentialVersion(0, malformed)).toBe(false);
        expect(await jwt({ uid: id })).toBeNull();
        mocks.live.mockResolvedValue({ ...row, credentialVersion: undefined });
        expect(await jwt({ uid: id })).toMatchObject({ uid: id });
    });
    it('rejects an old JWT after a reset and accepts a new version only', async () => {
        expect(await jwt({ uid: id, credentialVersion: 1 })).toBeNull();
        expect(await jwt({ uid: id, credentialVersion: 2 })).toMatchObject({ credentialVersion: 2 });
        expect(await jwt({}, { id, roles: ['student'], credentialVersion: 2 })).toMatchObject({ uid: id, credentialVersion: 2 });
        await expect(jwt({}, { id, roles: ['student'], credentialVersion: 1 })).rejects.toThrow('Unable to establish');
        mocks.live.mockRejectedValue(new Error('db unavailable'));
        expect(await jwt({ uid: id, credentialVersion: 2 })).toBeNull();
    });
    it('cannot issue a successful credentials sign-in if verified password snapshot no longer matches', async () => {
        mocks.update.mockResolvedValueOnce({ matchedCount: 0 });
        expect(await credentials.authorize({ email, password: 'Password1' })).toBeNull();
        expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
            _id: id, email, passwordHash: 'old-hash', status: 'active', selfClosedAt: null, $expr: expect.any(Object), $and: expect.arrayContaining([{ credentialVersion: 2 }]),
        }), expect.anything());
        expect(await credentials.authorize({ email, password: 'Password1' })).toMatchObject({ id, credentialVersion: 2 });
    });
    it.each([{ selfClosedAt: new Date() }, { email: `deleted-${id}@deleted.invalid` }])('denies recreated credential and live session on a closed historical row %#', async (closure) => {
        const closed = { ...row, ...closure, passwordHash: 'old-hash', emailVerified: new Date() };
        mocks.exec.mockResolvedValue(closed);
        mocks.live.mockResolvedValue(closed);
        expect(await credentials.authorize({ email: closed.email, password: 'Password1' })).toBeNull();
        expect(await jwt({ uid: id, credentialVersion: 2 })).toBeNull();
        expect(await signInGoogle({ email: closed.email }, { email: closed.email, email_verified: true })).toBe(false);
        expect(mocks.verify).not.toHaveBeenCalled();
        expect(mocks.update).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
    });
    it('uses an atomic failed-attempt increment/lock under the exact credential guard', async () => {
        mocks.verify.mockResolvedValue(false);
        expect(await credentials.authorize({ email, password: 'Wrong' })).toBeNull();
        expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ passwordHash: 'old-hash' }), [
            { $set: { failedLoginAttempts: expect.objectContaining({ $cond: expect.any(Array) }), lockedUntil: expect.objectContaining({ $cond: expect.any(Array) }) } },
        ]);
    });
});

describe('Google verified mailbox linking', () => {
    it('requires the verified claim from the actual provider and matching email', () => {
        expect(verifiedGoogleMailbox('google', { email, email_verified: true }, email)).toBe(true);
        expect(verifiedGoogleMailbox('google', { email, email_verified: 'true' }, email)).toBe(false);
        expect(verifiedGoogleMailbox('google', { email: 'foreign@example.invalid', email_verified: true }, email)).toBe(false);
        expect(verifiedGoogleMailbox('other', { email, email_verified: true }, email)).toBe(false);
        expect(canLinkVerifiedGoogleMailbox({ passwordHash: 'local-hash' })).toBe(false);
        expect(canLinkVerifiedGoogleMailbox({ passwordHash: 'local-hash', emailVerified: new Date() })).toBe(true);
        expect(canLinkVerifiedGoogleMailbox({})).toBe(true);
    });
    it('blocks an unverified existing local password account, preserving verified and provider-only access', async () => {
        mocks.exec.mockResolvedValueOnce({ ...row, passwordHash: 'local-hash', emailVerified: null });
        expect(await signInGoogle({ email }, { email, email_verified: true })).toBe(false);
        expect(mocks.update).not.toHaveBeenCalled();
        const verified = { email };
        expect(await signInGoogle(verified, { email, email_verified: true })).toBe(true);
        expect(verified).toMatchObject({ id, credentialVersion: 2 });
        mocks.exec.mockResolvedValueOnce({ ...row, passwordHash: undefined, emailVerified: null });
        expect(await signInGoogle({ email }, { email, email_verified: true })).toBe(true);
    });
    it('rejects false or missing provider verification before database linking', async () => {
        expect(await signInGoogle({ email }, { email, email_verified: false })).toBe(false);
        expect(mocks.find).not.toHaveBeenCalled();
        expect(mocks.create).not.toHaveBeenCalled();
    });
});
