import { describe, expect, it } from 'vitest';
import { LOAN_PROVIDER_SEEDS } from '@/db/seeds/data/finance.data';
import { slugify } from '@/lib/utils';
import {
    DEMO_LENDER_MARKER, isDemoLoanProvider, isDemoLoanProduct, nonDemoLoanProviderFilter, nonDemoLoanProductFilter,
    recordedLoanRange, recordedLoanMoney, recordedLoanDuration, recordedLoanPositiveFlag, recordedLoanRate,
} from '@/lib/finance/catalogue-trust';

describe('public loan catalogue trust', () => {
    it('suppresses all eight exact source-identified demo providers and 16 exact possible generated product identities', () => {
        expect(LOAN_PROVIDER_SEEDS).toHaveLength(8);
        for (const seed of LOAN_PROVIDER_SEEDS) {
            expect(isDemoLoanProvider(seed)).toBe(true);
            expect(nonDemoLoanProviderFilter.$nor).toContainEqual({ name: seed.name, slug: seed.slug });
            for (const purpose of ['Domestic Study', 'Study Abroad']) {
                const product = { providerName: seed.name, name: seed.name + ' ' + purpose + ' Loan', slug: slugify(seed.name + ' ' + purpose) };
                expect(isDemoLoanProduct(product)).toBe(true);
                expect(nonDemoLoanProductFilter.$nor).toContainEqual(product);
            }
        }
    });

    it('suppresses canonical explicit demo notice even if other fields were edited, but not incidental text or similar identities', () => {
        expect(isDemoLoanProvider({ slug: 'custom-bank', name: 'Custom Bank', detailsHtml: '<p>' + DEMO_LENDER_MARKER + '</p>' })).toBe(true);
        expect(isDemoLoanProduct({ slug: 'custom-product', featuresHtml: DEMO_LENDER_MARKER })).toBe(true);
        expect(isDemoLoanProvider({ slug: 'nexora-finance', name: 'Other edited provider' })).toBe(false);
        expect(isDemoLoanProvider({ slug: 'real-bank', name: 'Real bank', detailsHtml: '<p>This is not a demonstration.</p>' })).toBe(false);
        expect(isDemoLoanProduct({ slug: 'custom-verified-product', name: 'Education loan', providerName: 'Real bank' })).toBe(false);
    });

    it('keeps explicit zero apart from missing, invalid and conflicting loan fields', () => {
        expect(recordedLoanRate(0)).toBe('0%');
        expect(recordedLoanRate(undefined)).toBe('Not recorded');
        expect(recordedLoanRate(NaN)).toBe('Not recorded');
        expect(recordedLoanRate(101)).toBe('Not recorded');
        expect(recordedLoanRange(8.5, undefined)).toContain('max not recorded');
        expect(recordedLoanRange(undefined, 12)).toContain('min not recorded');
        expect(recordedLoanRange(12, 8)).toBe('Conflicting recorded bounds');
        expect(recordedLoanRange()).toBe('Not recorded');
        expect(recordedLoanMoney(-100)).toBe('Not recorded');
        expect(recordedLoanDuration(0, 'months')).toBe('0 months');
        expect(recordedLoanDuration(undefined, 'months')).toBe('Not recorded');
        expect(recordedLoanPositiveFlag(false)).toBe('Not confirmed');
        expect(recordedLoanPositiveFlag(undefined)).toBe('Not confirmed');
        expect(recordedLoanPositiveFlag(true)).toBe('Recorded: yes');
    });
});
