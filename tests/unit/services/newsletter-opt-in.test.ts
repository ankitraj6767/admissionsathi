import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
    enabled: vi.fn(), claim: vi.fn(), current: vi.fn(), finish: vi.fn(),
    reserve: vi.fn(), confirm: vi.fn(), unsubscribe: vi.fn(), rate: vi.fn(), after: vi.fn(),
    config: { CAPABILITY_EMAIL_ORIGIN: 'https://mail-actions.example' as string | undefined, EMAIL_PROVIDER: 'resend', RESEND_API_KEY: 'synthetic-test-provider-key', EMAIL_FROM: 'Test <sender@example.invalid>', AUTH_SECRET: 'newsletter-fixture-secret-7kG9cR3fH2Q8mZ1s' },
}));
vi.mock('@/db/repositories/newsletter.repository', () => ({
    newsletterEnabledForCollection: mocks.enabled, claimNewsletterConfirmation: mocks.claim,
    findClaimedNewsletterConfirmation: mocks.current, finishNewsletterConfirmation: mocks.finish,
    reserveNewsletterOptIn: mocks.reserve, confirmNewsletterHash: mocks.confirm, unsubscribeNewsletterHash: mocks.unsubscribe,
}));
vi.mock('@/lib/env', () => ({ env: mocks.config }));
vi.mock('@/config/site', () => ({ siteConfig: { url: 'https://unverified-canonical.example', name: 'Admission Sathi', tagline: 'Admissions' } }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate }));
vi.mock('next/server', () => ({ after: mocks.after }));

import {
    CONFIRMATION_VALID_MS, deriveNewsletterCapability, matchesNewsletterHash, newsletterCapabilityUrl,
    configuredCapabilityOrigin, newsletterProviderAvailable, prepareNewsletterPending, hashNewsletterCapability,
} from '@/lib/newsletter-capabilities';
import { notificationDeliveryDecision } from '@/lib/notification-preference-policy';
import { buildNewsletterConfirmation, processNewsletterConfirmations } from '@/services/newsletter.service';
import { requestNewsletterOptInAction, updateNewsletterPreferenceAction } from '@/actions/newsletter.actions';
import type { NewsletterSubscriptionDoc } from '@/db/models/newsletter.model';

const email = 'student@example.invalid';
const secret = mocks.config.AUTH_SECRET;
const now = new Date();
const prepared = prepareNewsletterPending(email, secret, now);
const row: NewsletterSubscriptionDoc = {
    ...prepared, email, consentGiven: true, consentVersion: 'newsletter-explicit-v1', retainsConsentHistory: false,
    status: 'pending', confirmationDelivery: 'processing', createdAt: now, updatedAt: now,
};
const claim = { _id: row._id, generation: row.generation };

beforeEach(() => {
    vi.resetAllMocks();
    mocks.config.CAPABILITY_EMAIL_ORIGIN = 'https://mail-actions.example';
    mocks.config.EMAIL_PROVIDER = 'resend';
    mocks.enabled.mockResolvedValue(true);
    mocks.rate.mockResolvedValue({ success: true });
    mocks.claim.mockResolvedValueOnce(claim).mockResolvedValue(null);
    mocks.current.mockResolvedValue(row);
});

describe('newsletter capabilities', () => {
    it('uses random generations, distinct single-purpose capabilities and hashes only', () => {
        const next = prepareNewsletterPending(email.toUpperCase(), secret, now);
        expect(next._id).toBe(prepared._id);
        expect(next.generation).not.toBe(prepared.generation);
        expect(next.confirmationTokenHash).not.toBe(prepared.confirmationTokenHash);
        const confirm = deriveNewsletterCapability(secret, row._id, row.generation, 'confirm');
        const unsubscribe = deriveNewsletterCapability(secret, row._id, row.generation, 'unsubscribe');
        expect(confirm).toMatch(/^[A-Za-z0-9_-]{43}$/);
        expect(confirm).not.toBe(unsubscribe);
        expect(matchesNewsletterHash(confirm, row.confirmationTokenHash!)).toBe(true);
        expect(matchesNewsletterHash(unsubscribe, row.confirmationTokenHash!)).toBe(false);
        expect(matchesNewsletterHash(confirm, next.confirmationTokenHash)).toBe(false);
        expect(JSON.stringify(prepared)).not.toContain(confirm);
        expect(prepared.confirmationExpiresAt.getTime() - now.getTime()).toBe(CONFIRMATION_VALID_MS);
    });
    it('puts capabilities only in fragment links with fixed purpose routes', () => {
        const url = new URL(newsletterCapabilityUrl('https://admissionsathi.example', 'unsubscribe', 'x'.repeat(43)));
        expect(url.pathname).toBe('/newsletter/unsubscribe');
        expect(url.search).toBe('');
        expect(url.hash).toBe('#token=' + 'x'.repeat(43));
    });
    it('pauses when the provider, secure origin or real secret are unavailable', () => {
        expect(newsletterProviderAvailable(mocks.config, 'https://admissionsathi.example')).toBe(true);
        for (const config of [
            { ...mocks.config, EMAIL_PROVIDER: 'console' },
            { ...mocks.config, EMAIL_PROVIDER: 'smtp' },
            { ...mocks.config, RESEND_API_KEY: undefined },
            { ...mocks.config, AUTH_SECRET: 'test-auth-secret-not-for-production' },
        ]) expect(newsletterProviderAvailable(config, 'https://admissionsathi.example')).toBe(false);
        for (const origin of ['http://admissionsathi.example', 'https://localhost', 'https://admissionsathi.example/path', 'https://user:pass@admissionsathi.example', 'https://127.0.0.1']) {
            expect(newsletterProviderAvailable(mocks.config, origin)).toBe(false);
        }
    });
    it('renders two explicit links with no misleading active-subscription copy', () => {
        const message = buildNewsletterConfirmation(row, secret, 'https://admissionsathi.example')!;
        expect(message.to).toBe(email);
        expect(message.body).toContain('not an active subscription');
        expect(message.html).toContain('/newsletter/confirm#token=');
        expect(message.html).toContain('/newsletter/unsubscribe#token=');
        expect(buildNewsletterConfirmation(row, secret + '-rotated', 'https://admissionsathi.example')).toBeNull();
        expect(buildNewsletterConfirmation({ ...row, email: 'different@example.invalid' }, secret, 'https://admissionsathi.example')).toBeNull();
        expect(buildNewsletterConfirmation({ ...row, status: 'unsubscribed' }, secret, 'https://admissionsathi.example')).toBeNull();
    });
});

describe('strict public opt-in and token-only state changes', () => {
    it('rejects missing, false or string consent without collecting contact', async () => {
        for (const consent of [undefined, false, 'true']) {
            expect(await requestNewsletterOptInAction({ email, consent })).toMatchObject({ ok: false });
        }
        expect(mocks.reserve).not.toHaveBeenCalled();
    });
    it('does not collect with console or disabled administrative setting', async () => {
        mocks.config.EMAIL_PROVIDER = 'console';
        expect(await requestNewsletterOptInAction({ email, consent: true })).toMatchObject({ ok: false });
        mocks.config.EMAIL_PROVIDER = 'resend';
        mocks.enabled.mockResolvedValue(false);
        expect(await requestNewsletterOptInAction({ email, consent: true })).toMatchObject({ ok: false });
        expect(mocks.reserve).not.toHaveBeenCalled();
        expect(mocks.after).not.toHaveBeenCalled();
    });
    it('answers new and existing contacts identically and schedules only a new reservation', async () => {
        mocks.reserve.mockResolvedValueOnce(row._id).mockResolvedValueOnce(null);
        const fresh = await requestNewsletterOptInAction({ email: ' Student@Example.invalid ', consent: true });
        const duplicate = await requestNewsletterOptInAction({ email, consent: true });
        expect(fresh).toEqual(duplicate);
        expect(fresh).toMatchObject({ ok: true, data: null });
        expect(JSON.stringify(fresh)).not.toContain(email);
        expect(mocks.reserve).toHaveBeenCalledWith(email, secret);
        expect(mocks.after).toHaveBeenCalledTimes(1);
        expect(mocks.rate.mock.calls.some(([arg]) => arg.identifier === email)).toBe(false);
    });
    it('keeps rate-limited address response uniform without queuing or saving', async () => {
        mocks.reserve.mockResolvedValue(null);
        const normal = await requestNewsletterOptInAction({ email, consent: true });
        mocks.reserve.mockClear();
        mocks.rate.mockResolvedValue({ success: false });
        expect(await requestNewsletterOptInAction({ email, consent: true })).toEqual(normal);
        expect(mocks.reserve).not.toHaveBeenCalled();
    });
    it('never accepts an email or record ID as a preference credential', async () => {
        const malformed = await updateNewsletterPreferenceAction({ purpose: 'unsubscribe', token: email });
        const token = deriveNewsletterCapability(secret, row._id, row.generation, 'unsubscribe');
        expect(await updateNewsletterPreferenceAction({ purpose: 'unsubscribe', token })).toEqual(malformed);
        expect(mocks.unsubscribe).toHaveBeenCalledExactlyOnceWith(hashNewsletterCapability(token));
        expect(mocks.confirm).not.toHaveBeenCalled();
        expect(await updateNewsletterPreferenceAction({ purpose: 'confirm', token })).toEqual(malformed);
        expect(mocks.confirm).toHaveBeenCalledExactlyOnceWith(hashNewsletterCapability(token));
    });
});

describe('confirmation outbox', () => {
    it('does not introduce a generic newsletter broadcast or campaign allowlist bypass', () => {
        for (const event of ['newsletter.confirmation', 'newsletter.campaign']) {
            expect(notificationDeliveryDecision({ event, audience: 'broadcast', channel: 'email', payload: { to: email } }, null).allowed).toBe(false);
        }
    });
    it('only records acceptance for the current pending generation with an actual provider receipt', async () => {
        const send = vi.fn().mockResolvedValue({ ok: true, providerId: 'provider-receipt' });
        expect(await processNewsletterConfirmations(send, { id: row._id })).toEqual({ processed: 1, sent: 1, failed: 0, cancelled: 0 });
        expect(mocks.claim).toHaveBeenCalledWith(expect.any(Date), row._id);
        expect(send).toHaveBeenCalledTimes(1);
        expect(send.mock.calls[0][0].body).toContain('https://mail-actions.example/newsletter/confirm#token=');
        expect(send.mock.calls[0][0].body).not.toContain('unverified-canonical.example');
        expect(mocks.finish).toHaveBeenCalledWith(claim, 'accepted', 'provider-receipt');
    });
    it('does not send when pending generation is revoked, expired or absent', async () => {
        mocks.current.mockResolvedValue(null);
        const send = vi.fn();
        expect(await processNewsletterConfirmations(send)).toMatchObject({ cancelled: 1, sent: 0 });
        expect(send).not.toHaveBeenCalled();
        expect(mocks.finish).toHaveBeenCalledWith(claim, 'cancelled');
    });
    it('never claims work in console mode or after disabling collection', async () => {
        const send = vi.fn();
        mocks.config.EMAIL_PROVIDER = 'console';
        expect(await processNewsletterConfirmations(send)).toMatchObject({ processed: 0 });
        mocks.config.EMAIL_PROVIDER = 'resend'; mocks.enabled.mockResolvedValue(false);
        expect(await processNewsletterConfirmations(send)).toMatchObject({ processed: 0 });
        expect(mocks.claim).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
    });
    it('marks console simulation or missing receipt failed, not delivered', async () => {
        for (const response of [{ ok: true, providerId: 'console' }, { ok: true }, { ok: false }]) {
            mocks.claim.mockReset().mockResolvedValueOnce(claim).mockResolvedValue(null);
            expect(await processNewsletterConfirmations(vi.fn().mockResolvedValue(response))).toMatchObject({ sent: 0, failed: 1 });
            expect(mocks.finish).toHaveBeenCalledWith(claim, 'failed');
        }
    });
});

describe('explicit capability origin', () => {
    it('validates a separately configured HTTPS origin and rejects unsafe or absent configuration', () => {
        expect(configuredCapabilityOrigin('https://mail-actions.example/')).toBe('https://mail-actions.example');
        for (const val of [undefined, '', 'https://mail-actions.example:8443', 'https://mail-actions.example/path', 'https://mail-actions.example.', 'https://127.0.0.1', 'http://mail-actions.example']) {
            expect(configuredCapabilityOrigin(val)).toBeNull();
        }
    });
    it('fails closed before claiming a newsletter message without a verified configured origin', async () => {
        mocks.config.CAPABILITY_EMAIL_ORIGIN = undefined;
        const send = vi.fn();
        expect(await processNewsletterConfirmations(send)).toMatchObject({ processed: 0 });
        expect(mocks.claim).not.toHaveBeenCalled();
        expect(send).not.toHaveBeenCalled();
    });
});
