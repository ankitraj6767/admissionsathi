import { beforeEach, describe, expect, it, vi } from 'vitest';
const mocks = vi.hoisted(() => ({ rate: vi.fn() }));
vi.mock('@/lib/rate-limit', () => ({ rateLimit: mocks.rate }));
import { guardPublicIntake, intakeRateIdentity, isLegacyIntakeRetryKey, scopedIntakeRetryKey } from '@/lib/public-intake-guard';
import { mintIntakeReference, isIntakeDuplicateKey } from '@/lib/intake-reference';
import { safeLeadAttribution, safeBrowserIntakeAttribution } from '@/lib/intake-attribution';
import { safeIntakeAnalyticsProperties } from '@/lib/intake-analytics-privacy';

beforeEach(() => {
    vi.resetAllMocks();
    mocks.rate.mockResolvedValue({ success: true });
});
describe('public intake guard', () => {
    it('hashes normalized contacts, equivalent Indian phone and email spellings share a bucket', async () => {
        expect(intakeRateIdentity('phone', '+91 9876543210')).toBe(intakeRateIdentity('phone', '9876543210'));
        expect(intakeRateIdentity('email', ' User@example.com ')).toBe(intakeRateIdentity('email', 'user@example.com'));
        await guardPublicIntake('lead', '+91 9876543210', 'account-secret');
        expect(mocks.rate).toHaveBeenCalledTimes(3);
        expect(mocks.rate.mock.calls.map(([input]) => input.key)).toEqual(['intake:lead:device', 'intake:lead:contact', 'intake:lead:account']);
        expect(mocks.rate.mock.calls[0][0]).not.toHaveProperty('identifier');
        expect(mocks.rate.mock.calls[1][0].identifier).toMatch(/^[a-f0-9]{64}$/);
        expect(JSON.stringify(mocks.rate.mock.calls)).not.toContain('9876543210');
        expect(JSON.stringify(mocks.rate.mock.calls)).not.toContain('account-secret');
    });
    it('rejects rotating contacts at device quota before touching contact or account bucket', async () => {
        mocks.rate.mockResolvedValueOnce({ success: false });
        expect(await guardPublicIntake('loan', '9876543200')).toMatchObject({ success: false });
        expect(mocks.rate).toHaveBeenCalledTimes(1);
        expect(mocks.rate.mock.calls[0][0].key).toBe('intake:loan:device');
    });
    it('preserves stable purpose-bound retry keys without raw key, separates booking lead and predictor legacy namespace', () => {
        const key = scopedIntakeRetryKey('booking', 'private-browser-key');
        expect(key).toMatch(/^int1_[a-f0-9]{56}$/);
        expect(key).not.toContain('private-browser-key');
        expect(scopedIntakeRetryKey('booking', 'private-browser-key')).toBe(key);
        expect(scopedIntakeRetryKey('lead:booking:counselling_page', 'private-browser-key')).not.toBe(key);
        expect(isLegacyIntakeRetryKey(key)).toBe(false);
        expect(isLegacyIntakeRetryKey('pred1_' + 'a'.repeat(48))).toBe(false);
        expect(isLegacyIntakeRetryKey('legacy-form-token')).toBe(true);
    });
    it('keeps the existing AS/BK numeric format and recognizes unique-index collision only', () => {
        const date = new Date(2026, 11, 26);
        expect(mintIntakeReference('AS', date)).toMatch(/^AS2612\d{5}$/);
        expect(mintIntakeReference('BK', date)).toMatch(/^BK2612\d{5}$/);
        expect(isIntakeDuplicateKey({ code: 11000 })).toBe(true);
        expect(isIntakeDuplicateKey(new Error('duplicate'))).toBe(false);
    });
    it('strips raw referrer query, sensitive paths, tracking term and obvious contact values from attribution', () => {
        const input = { source: 'google', medium: 'cpc', campaign: 'admissions_2027', content: 'user@example.com', term: 'PRIVATE_VISITOR_QUERY', gclid: 'valid_click-abc', fbclid: '9876543210', referrer: 'https://example.test/path?token=PRIVATE_REFERRER#secret', landingPage: '/colleges/personal-record?private=token' };
        expect(safeLeadAttribution(input)).toEqual({ source: 'google', medium: 'cpc', campaign: 'admissions_2027', gclid: 'valid_click-abc', referrer: 'https://example.test', landingPage: '/colleges' });
        expect(safeLeadAttribution({ landingPage: '/verify-email/PRIVATE', referrer: 'javascript:alert(1)' })).toBeUndefined();
        expect(safeBrowserIntakeAttribution({ utm_source: 'google', utm_term: 'PRIVATE', referrer: 'https://example.test/reset?token=PRIVATE', landing_page: '/dashboard/private' })).toEqual({ utm_source: 'google', referrer: 'https://example.test' });
    });
    it('keeps only closed enum analytics props, never receipt and contact details', () => {
        expect(safeIntakeAnalyticsProperties('booking_created', { type: 'college', reference: 'PRIVATE_BOOKING', email: 'PRIVATE_EMAIL' })).toEqual({ type: 'college' });
        expect(safeIntakeAnalyticsProperties('counselling_form_submit', { source: 'homepage_counselling_form', reference: 'PRIVATE_LEAD' })).toEqual({ source: 'homepage_counselling_form' });
        expect(safeIntakeAnalyticsProperties('counselling_form_submit', { source: 'predictor_submission', reference: 'PRIVATE' })).toEqual({});
    });
});
