import { describe, expect, it } from 'vitest';
import { hasRecordedLoanTerms, loanProviderIdentityEvidence } from '@/lib/finance/loan-provider-evidence';
import { validateSourceClaimMutation, sourceClaimGuardFields, preserveOmittedSourceClaimFields } from '@/lib/admin/source-claims';

const now = new Date('2026-12-26T04:00:00Z');
const valid = {
    name: 'State Bank of India', slug: 'state-bank-of-india', providerType: 'Public Bank', status: 'published',
    sourceUrl: 'https://sbi.bank.in/web/student-platform/sbi-student-loan-scheme',
    sourceScope: 'identity-only', sourceRetrievedAt: '2026-12-26',
    sourceNote: 'Official identity and education loan information only; rates not verified.',
};

describe('loan provider evidence and admin publication gate', () => {
    it('shows identity-only date and source while terms remain genuinely missing', () => {
        expect(loanProviderIdentityEvidence(valid, now)).toEqual({ url: valid.sourceUrl, date: '2026-12-26', note: valid.sourceNote, scope: 'identity-only' });
        expect(hasRecordedLoanTerms({})).toBe(false);
        expect(hasRecordedLoanTerms({ coversAbroad: false })).toBe(false);
        expect(hasRecordedLoanTerms({ interestRateMin: 0 })).toBe(true);
    });

    it('withholds malformed credentials, missing scope, and impossible/future review dates', () => {
        for (const patch of [
            { sourceScope: undefined }, { sourceScope: 'verified-terms' },
            { sourceUrl: 'https://user@bank.example.com/' },
            { sourceUrl: 'https://sbi.bank.in/?token=secret' },
            { sourceUrl: 'http://sbi.bank.in/' },
            { sourceRetrievedAt: '2026-12-27' },
            { sourceRetrievedAt: '2026-02-30' },
            { sourceNote: 'short' },
        ]) expect(loanProviderIdentityEvidence({ ...valid, ...patch }, now)).toBeNull();
    });

    it('requires identity evidence for new or changed public providers, preserves unrelated legacy edits', () => {
        const options = { now };
        expect(() => validateSourceClaimMutation('LoanProvider', null, valid, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('LoanProvider', null, { ...valid, sourceUrl: undefined }, options)).toThrow(/source URL/);
        expect(() => validateSourceClaimMutation('LoanProvider', null, { ...valid, sourceScope: undefined }, options)).toThrow(/identity-only/);
        expect(() => validateSourceClaimMutation('LoanProvider', null, { ...valid, sourceRetrievedAt: '2026-12-27' }, options)).toThrow(/today/);
        const legacy = { name: 'Existing lender', status: 'published' };
        expect(() => validateSourceClaimMutation('LoanProvider', legacy, { isFeatured: true }, options)).not.toThrow();
        expect(() => validateSourceClaimMutation('LoanProvider', legacy, { name: 'Edited lender' }, options)).toThrow(/source URL/);
        expect(() => validateSourceClaimMutation('LoanProvider', legacy, { status: 'draft' }, options)).not.toThrow();
        expect(sourceClaimGuardFields('LoanProvider')).toContain('sourceScope');
        expect(preserveOmittedSourceClaimFields('LoanProvider', { isFeatured: true }, { isFeatured: true, sourceScope: '', interestRateMin: 0 })).toEqual({ isFeatured: true });
    });

    it('rejects re-publishing or reclassifying known demonstration identities and invalid recorded numeric bounds', () => {
        const demo = { ...valid, name: 'Bharat Sampann Bank', slug: 'bharat-sampann-bank', status: 'draft' };
        expect(() => validateSourceClaimMutation('LoanProvider', demo, { ...valid }, { now })).toThrow(/demonstration/);
        expect(() => validateSourceClaimMutation('LoanProvider', null, { ...demo, status: 'published' }, { now })).toThrow(/demonstration/);
        expect(() => validateSourceClaimMutation('LoanProvider', demo, { status: 'draft' }, { now })).not.toThrow();
        expect(() => validateSourceClaimMutation('LoanProvider', null, { ...valid, interestRateMin: 15, interestRateMax: 8 }, { now })).toThrow(/minimum rate/);
        expect(() => validateSourceClaimMutation('LoanProvider', null, { ...valid, applyUrl: 'https://sbi.bank.in/?token=secret' }, { now })).toThrow(/public HTTPS/);
    });
});
