import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    reserve: vi.fn(), claim: vi.fn(), current: vi.fn(), finish: vi.fn(), redeem: vi.fn(),
    actor: vi.fn(), rate: vi.fn(), audit: vi.fn(), after: vi.fn(), dispatch: vi.fn(),
    config: { EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 'synthetic-email-verification-key', EMAIL_FROM: 'Test <sender@example.invalid>', AUTH_SECRET: 'synthetic-mailbox-verification-v1-x7Gs12qJ9z', CAPABILITY_EMAIL_ORIGIN: 'https://admissionsathi.example' as string | undefined },
}));
vi.mock('@/db/repositories/mailbox-verification.repository', () => ({
    reserveMailboxVerification: mocks.reserve, claimMailboxVerification: mocks.claim,
    findClaimedMailboxVerification: mocks.current, finishMailboxVerificationDispatch: mocks.finish,
    redeemMailboxVerification: mocks.redeem,
}));
vi.mock('@/lib/env', () => ({ env: mocks.config }));
vi.mock('@/config/site', () => ({ siteConfig: { url: 'https://seo-origin.example', name: 'Admission Sathi', tagline: 'Admissions' } }));
vi.mock('@/lib/auth/session', () => ({ getCurrentActor: mocks.actor }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate }));
vi.mock('@/services/audit.service', () => ({ recordAudit: mocks.audit }));
vi.mock('next/server', () => ({ after: mocks.after }));
vi.mock('@/services/notification.service', () => ({ dispatchMailboxVerificationDeliveries: mocks.dispatch }));

import {
    deriveMailboxProof, hashMailboxProof, matchesMailboxProof, prepareMailboxVerification, mailboxVerificationUrl, MAILBOX_VERIFICATION_TTL_MS,
} from '@/lib/auth/mailbox-verification-proof';
import { deriveResetProof } from '@/lib/auth/password-recovery-proof';
import { deriveNewsletterCapability } from '@/lib/newsletter-capabilities';
import {
    mailboxVerificationProviderReady, completeMailboxVerification, processMailboxVerificationDeliveries,
} from '@/services/mailbox-verification.service';
import { requestMailboxVerificationAction, verifyMailboxAction } from '@/actions/mailbox-verification.actions';
import { notificationDeliveryDecision } from '@/lib/notification-preference-policy';

const id = '6a647bb04a9a6303e5d22078', email = 'student@example.invalid', secret = mocks.config.AUTH_SECRET;
const actor = { id, email, name: 'Student', roles: ['student'], permissions: [] };
const now = new Date();
const verification = prepareMailboxVerification(secret, id, email, 2, now);
const proof = deriveMailboxProof(secret, id, email, 2, verification.generation);
const claim = { _id: id, generation: verification.generation };
const row = { _id: id, email, credentialVersion: 2, emailVerification: verification };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.config.EMAIL_PROVIDER = 'resend';
    mocks.config.CAPABILITY_EMAIL_ORIGIN = 'https://admissionsathi.example';
    mocks.actor.mockResolvedValue(actor);
    mocks.rate.mockResolvedValue({ success: true });
    mocks.reserve.mockResolvedValue(id);
    mocks.claim.mockResolvedValueOnce(claim).mockResolvedValue(null);
    mocks.current.mockResolvedValue(row);
    mocks.redeem.mockResolvedValue(true);
});

describe('purpose-bound mailbox verification proof', () => {
    it('stores only hashes, expires in 48 hours, and cannot reuse reset or newsletter capabilities', () => {
        expect(proof).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(verification.expiresAt.getTime() - now.getTime()).toBe(MAILBOX_VERIFICATION_TTL_MS);
        expect(JSON.stringify(verification)).not.toContain(proof);
        expect(matchesMailboxProof(proof, verification.tokenHash)).toBe(true);
        for (const foreign of [
            deriveMailboxProof(secret, 'another-user', email, 2, verification.generation),
            deriveMailboxProof(secret, id, 'new@example.invalid', 2, verification.generation),
            deriveMailboxProof(secret, id, email, 3, verification.generation),
            deriveMailboxProof(secret, id, email, 2, prepareMailboxVerification(secret, id, email, 2, now).generation),
            deriveResetProof(secret, id, email, 2, verification.generation),
            deriveNewsletterCapability(secret, id, verification.generation, 'confirm'),
        ]) expect(matchesMailboxProof(foreign, verification.tokenHash)).toBe(false);
        expect(mailboxVerificationUrl('https://admissionsathi.example', proof)).toBe('https://admissionsathi.example/verify-email#token=' + proof);
    });
    it('requires explicit safe capability origin and a real provider; never falls back to SEO or console', () => {
        expect(mailboxVerificationProviderReady()).toBe(true);
        for (const origin of [undefined, 'https://user:pass@admissionsathi.example', 'https://admissionsathi.example/?next=evil', 'http://admissionsathi.example', 'https://127.0.0.1']) {
            mocks.config.CAPABILITY_EMAIL_ORIGIN = origin;
            expect(mailboxVerificationProviderReady()).toBe(false);
        }
        mocks.config.CAPABILITY_EMAIL_ORIGIN = 'https://admissionsathi.example';
        mocks.config.EMAIL_PROVIDER = 'console';
        expect(mailboxVerificationProviderReady()).toBe(false);
    });
});

describe('explicit signed-in owner request and redemption', () => {
    it('requires a live actor before request or redemption and never accepts recipient/owner overrides', async () => {
        mocks.actor.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
        expect(await requestMailboxVerificationAction()).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        expect(await verifyMailboxAction(proof)).toMatchObject({ ok: false, code: 'UNAUTHENTICATED' });
        expect(mocks.reserve).not.toHaveBeenCalled();
        expect(mocks.redeem).not.toHaveBeenCalled();
        // JS callers can pass extra args; the exported action ignores them.
        const call = requestMailboxVerificationAction as (...args: unknown[]) => ReturnType<typeof requestMailboxVerificationAction>;
        expect(await call({ ownerId: 'foreign', email: 'attacker@example.invalid' })).toMatchObject({ ok: true, data: null });
        expect(mocks.reserve).toHaveBeenCalledExactlyOnceWith(id, email, secret);
        expect(mocks.after).toHaveBeenCalledTimes(1);
        await mocks.after.mock.calls[0][0]();
        expect(mocks.dispatch).toHaveBeenCalledExactlyOnceWith({ id });
    });
    it('does not collect or claim a verification request without provider or explicit origin', async () => {
        mocks.config.EMAIL_PROVIDER = 'console';
        expect(await requestMailboxVerificationAction()).toMatchObject({ ok: false, code: 'VALIDATION' });
        mocks.config.EMAIL_PROVIDER = 'resend'; mocks.config.CAPABILITY_EMAIL_ORIGIN = undefined;
        expect(await requestMailboxVerificationAction()).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.reserve).not.toHaveBeenCalled();
        expect(mocks.after).not.toHaveBeenCalled();
    });
    it('does not schedule duplicate pending or already verified requests or make false delivery claims', async () => {
        mocks.reserve.mockResolvedValue(null);
        const result = await requestMailboxVerificationAction();
        expect(result).toMatchObject({ ok: true, data: null, message: expect.stringContaining('No new verification link was queued') });
        expect(mocks.after).not.toHaveBeenCalled();
        mocks.rate.mockResolvedValue({ success: false });
        mocks.reserve.mockClear();
        expect(await requestMailboxVerificationAction()).toMatchObject({ ok: false, code: 'RATE_LIMITED' });
        expect(mocks.reserve).not.toHaveBeenCalled();
    });
    it('requires exact owner ID/email and hash for successful marker redemption with no token in audit', async () => {
        mocks.redeem.mockResolvedValueOnce(false).mockResolvedValueOnce(true);
        expect(await verifyMailboxAction(proof)).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.audit).not.toHaveBeenCalled();
        expect(await verifyMailboxAction(proof)).toMatchObject({ ok: true, data: null, message: expect.stringContaining('notification preferences have not changed') });
        expect(mocks.redeem).toHaveBeenCalledWith(id, email, hashMailboxProof(proof));
        expect(mocks.audit).toHaveBeenCalledExactlyOnceWith({ actor, action: 'account.email_verified', entity: 'User', entityId: id });
        expect(JSON.stringify(mocks.audit.mock.calls)).not.toContain(proof);
    });
    it('rejects email, ID and malformed text as capability without database redemption', async () => {
        expect(await completeMailboxVerification(id, email, email)).toBe(false);
        expect(await completeMailboxVerification(id, email, id)).toBe(false);
        expect(await verifyMailboxAction({ ownerId: id, token: proof })).toMatchObject({ ok: false, code: 'VALIDATION' });
        expect(mocks.redeem).not.toHaveBeenCalled();
    });
});

describe('separate private confirmation outbox', () => {
    it('uses only the configured origin and current mailbox, records acceptance not verified state', async () => {
        const send = vi.fn().mockResolvedValue({ ok: true, providerId: 'fake-provider-receipt' });
        expect(await processMailboxVerificationDeliveries(send, { id })).toEqual({ processed: 1, sent: 1, failed: 0, cancelled: 0 });
        expect(send).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
            to: email, body: expect.stringContaining('https://admissionsathi.example/verify-email#token=' + proof),
        }));
        expect(JSON.stringify(send.mock.calls)).not.toContain('seo-origin.example');
        expect(mocks.finish).toHaveBeenCalledWith(claim, 'accepted');
        expect(mocks.redeem).not.toHaveBeenCalled();
    });
    it('suppresses revoked/mismatched generation and rejects generic worker bypass', async () => {
        const send = vi.fn();
        mocks.current.mockResolvedValueOnce(null);
        expect(await processMailboxVerificationDeliveries(send)).toMatchObject({ sent: 0, cancelled: 1 });
        expect(send).not.toHaveBeenCalled();
        expect(notificationDeliveryDecision({ event: 'account.email_verification', audience: 'broadcast', channel: 'email', payload: { to: email } }, null).allowed).toBe(false);
    });
    it('never reaches a console provider or reports console/missing receipt as acceptance', async () => {
        const send = vi.fn().mockResolvedValue({ ok: true, providerId: 'console' });
        mocks.config.EMAIL_PROVIDER = 'console';
        expect(await processMailboxVerificationDeliveries(send)).toMatchObject({ processed: 0 });
        expect(mocks.claim).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
        mocks.config.EMAIL_PROVIDER = 'resend';
        expect(await processMailboxVerificationDeliveries(send)).toMatchObject({ sent: 0, failed: 1 });
        mocks.claim.mockReset().mockResolvedValueOnce(claim).mockResolvedValue(null);
        expect(await processMailboxVerificationDeliveries(vi.fn().mockResolvedValue({ ok: true }))).toMatchObject({ sent: 0, failed: 1 });
    });
});
