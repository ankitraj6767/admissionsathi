import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    reserve: vi.fn(), claim: vi.fn(), current: vi.fn(), finish: vi.fn(), redeemable: vi.fn(), redeem: vi.fn(),
    hash: vi.fn(), after: vi.fn(), rate: vi.fn(), dispatch: vi.fn(), audit: vi.fn(),
    config: { CAPABILITY_EMAIL_ORIGIN: 'https://mail-actions.example' as string | undefined, EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 'synthetic-recovery-test-provider', EMAIL_FROM: 'Test <sender@example.invalid>', AUTH_SECRET: 'recovery-fixture-secret-0123-XyZ98765' },
}));
vi.mock('@/db/repositories/password-recovery.repository', () => ({
    reservePasswordReset: mocks.reserve, claimPasswordReset: mocks.claim,
    findClaimedPasswordReset: mocks.current, finishPasswordResetDispatch: mocks.finish,
    findRedeemablePasswordReset: mocks.redeemable, redeemPasswordReset: mocks.redeem,
}));
vi.mock('@/lib/auth/password', () => ({ hashPassword: mocks.hash }));
vi.mock('@/lib/env', () => ({ env: mocks.config }));
vi.mock('@/config/site', () => ({ siteConfig: { url: 'https://unverified-canonical.example', name: 'Admission Sathi', tagline: 'Admissions' } }));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('next/cache', () => ({ revalidatePath: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate }));
vi.mock('@/lib/auth/session', () => ({ requireActor: vi.fn() }));
vi.mock('@/services/account.service', () => ({}));
// Account export is a separate action dependency; keep recovery tests isolated from Mongo.
vi.mock('@/services/account-export.service', () => ({ buildAccountExport: vi.fn() }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('@/services/notification.service', () => ({ dispatchPasswordResetDeliveries: mocks.dispatch }));

import { requestPasswordResetAction, resetPasswordAction } from '@/actions/account.actions';
import { completePasswordReset, processPasswordResetDeliveries } from '@/services/password-recovery.service';
import { deriveResetProof, hashResetProof, preparePasswordRecovery, matchesResetProof } from '@/lib/auth/password-recovery-proof';
import { resetPasswordSchema, signUpSchema } from '@/schemas/auth.schema';
import { notificationDeliveryDecision } from '@/lib/notification-preference-policy';

const id = '6a647bb04a9a6303e5d22078', email = 'student@example.invalid', secret = mocks.config.AUTH_SECRET;
const recovery = preparePasswordRecovery(secret, id, email, 0, new Date());
const token = deriveResetProof(secret, id, email, 0, recovery.generation);
const row = { _id: id, email, credentialVersion: 0, passwordHash: 'old-hash', passwordReset: recovery };
const claim = { _id: id, generation: recovery.generation };
const valid = { token, password: 'Password123', confirmPassword: 'Password123' };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.config.CAPABILITY_EMAIL_ORIGIN = 'https://mail-actions.example';
    mocks.config.EMAIL_PROVIDER = 'resend';
    mocks.rate.mockResolvedValue({ success: true });
    mocks.reserve.mockResolvedValue(id);
    mocks.claim.mockResolvedValueOnce(claim).mockResolvedValue(null);
    mocks.current.mockResolvedValue(row);
    mocks.redeemable.mockResolvedValue(row);
    mocks.hash.mockResolvedValue('new-hash');
    mocks.redeem.mockResolvedValue(true);
});

describe('reset capabilities and uniform requests', () => {
    it('stores only hashes bound to account, exact mailbox, generation and credential version', () => {
        expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(matchesResetProof(token, recovery.tokenHash)).toBe(true);
        expect(JSON.stringify(recovery)).not.toContain(token);
        for (const candidate of [
            deriveResetProof(secret, 'another-user', email, 0, recovery.generation),
            deriveResetProof(secret, id, 'new@example.invalid', 0, recovery.generation),
            deriveResetProof(secret, id, email, 1, recovery.generation),
            deriveResetProof(secret, id, email, 0, preparePasswordRecovery(secret, id, email, 0, new Date()).generation),
        ]) expect(matchesResetProof(candidate, recovery.tokenHash)).toBe(false);
    });
    it('returns the same reply before account lookup and schedules only after-response work', async () => {
        const first = await requestPasswordResetAction({ email });
        const other = await requestPasswordResetAction({ email: 'missing@example.invalid' });
        expect(first).toEqual(other);
        expect(first).toMatchObject({ ok: true, data: null });
        expect(mocks.reserve).not.toHaveBeenCalled();
        expect(mocks.after).toHaveBeenCalledTimes(2);
        expect(mocks.rate.mock.calls.some(([arg]) => arg.identifier === email)).toBe(false);
        await mocks.after.mock.calls[0][0]();
        expect(mocks.reserve).toHaveBeenCalledWith(email, secret);
        expect(mocks.dispatch).toHaveBeenCalledWith({ id });
        mocks.reserve.mockResolvedValue(null);
        mocks.dispatch.mockClear();
        await mocks.after.mock.calls[1][0]();
        expect(mocks.dispatch).not.toHaveBeenCalled();
    });
    it('provider-off and rate-limited requests remain uniform and cannot collect reset proof', async () => {
        const normal = await requestPasswordResetAction({ email });
        mocks.after.mockClear();
        mocks.config.EMAIL_PROVIDER = 'console';
        expect(await requestPasswordResetAction({ email })).toEqual(normal);
        mocks.config.EMAIL_PROVIDER = 'resend'; mocks.rate.mockResolvedValue({ success: false });
        expect(await requestPasswordResetAction({ email })).toEqual(normal);
        expect(mocks.after).not.toHaveBeenCalled();
        expect(mocks.reserve).not.toHaveBeenCalled();
    });
    it('rejects legacy generic raw-link event and never sends console reset email', async () => {
        expect(notificationDeliveryDecision({ event: 'account.password_reset', audience: 'broadcast', channel: 'email', payload: { to: email } }, null).allowed).toBe(false);
        mocks.config.EMAIL_PROVIDER = 'console';
        const send = vi.fn();
        expect(await processPasswordResetDeliveries(send)).toMatchObject({ processed: 0 });
        expect(mocks.claim).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
    });
});

describe('recovery dispatch and redemption', () => {
    it('uses private fragment capability at a real provider, records acceptance only, and never returns the token publicly', async () => {
        const send = vi.fn().mockResolvedValue({ ok: true, providerId: 'mock-provider-receipt' });
        expect(await processPasswordResetDeliveries(send, { id })).toEqual({ processed: 1, sent: 1, failed: 0, cancelled: 0 });
        expect(send).toHaveBeenCalledWith(expect.objectContaining({ to: email, body: expect.stringContaining('https://mail-actions.example/reset-password#token=' + token) }));
        expect(mocks.finish).toHaveBeenCalledWith(claim, 'accepted');
    });
    it('cancels stale recovery generation without dispatch and does not mark missing receipt accepted', async () => {
        mocks.current.mockResolvedValue(null);
        const send = vi.fn().mockResolvedValue({ ok: true });
        expect(await processPasswordResetDeliveries(send)).toMatchObject({ cancelled: 1, sent: 0 });
        expect(send).not.toHaveBeenCalled();
        mocks.claim.mockReset().mockResolvedValueOnce(claim).mockResolvedValue(null);
        mocks.current.mockResolvedValue(row);
        expect(await processPasswordResetDeliveries(send)).toMatchObject({ failed: 1, sent: 0 });
    });
    it('does not hash passwords for absent tokens or invalid strengths', async () => {
        mocks.redeemable.mockResolvedValue(null);
        expect(await completePasswordReset(token, 'Password123')).toEqual({ ok: false });
        expect(await completePasswordReset('old-query-token', 'Password123')).toEqual({ ok: false });
        expect(await completePasswordReset(token, 'short')).toEqual({ ok: false });
        expect(mocks.hash).not.toHaveBeenCalled();
        expect(mocks.redeem).not.toHaveBeenCalled();
    });
    it('hashes new password and requires atomic CAS success; no success for a losing concurrent reset', async () => {
        mocks.redeem.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        expect(await completePasswordReset(token, valid.password)).toEqual({ ok: false });
        expect(await resetPasswordAction(valid)).toMatchObject({ ok: true, data: null });
        expect(mocks.redeem).toHaveBeenCalledWith(row, hashResetProof(token), 'new-hash');
        expect(mocks.audit).toHaveBeenCalledExactlyOnceWith({ action: 'account.password_reset', entity: 'User', entityId: id });
    });
    it('rejects overlong bcrypt inputs in both new-password flows, including UTF-8 byte overflow', () => {
        const long = 'ValidPassword1' + '😀'.repeat(20);
        expect(resetPasswordSchema.safeParse({ ...valid, password: long, confirmPassword: long }).success).toBe(false);
        expect(signUpSchema.safeParse({ name: 'Student', email, password: long, confirmPassword: long, acceptTerms: true }).success).toBe(false);
    });
});

describe('explicit recovery mail origin', () => {
    it('does not reserve or dispatch a capability when the configured origin is missing', async () => {
        mocks.config.CAPABILITY_EMAIL_ORIGIN = undefined;
        const send = vi.fn();
        expect(await processPasswordResetDeliveries(send)).toMatchObject({ processed: 0 });
        expect(mocks.claim).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
        await requestPasswordResetAction({ email });
        expect(mocks.reserve).not.toHaveBeenCalled();
        expect(mocks.after).not.toHaveBeenCalled();
    });
});
