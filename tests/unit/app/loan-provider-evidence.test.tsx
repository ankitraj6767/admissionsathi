import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import EducationLoansPage from '@/app/(public)/education-loans/page';
import CompareLoansPage from '@/app/(public)/education-loans/compare/page';
import LoanProviderPage from '@/app/(public)/education-loans/[providerSlug]/page';
import { getLoanProvider, listLoanProviders } from '@/services/finance.service';

vi.mock('@/services/finance.service', () => ({ listLoanProviders: vi.fn(), getLoanProvider: vi.fn() }));
const lender = {
    _id: 'reviewed', name: 'Punjab National Bank', slug: 'punjab-national-bank', providerType: 'Public Bank',
    sourceUrl: 'https://pnb.bank.in/CF_education_loan.aspx', sourceRetrievedAt: '2026-12-26', sourceScope: 'identity-only',
    sourceNote: 'Official bank identity and education-loan information only; terms not verified.',
    documentsRequired: [], faqs: [], status: 'published',
};

describe('identity-only provider public source display', () => {
    it.each([EducationLoansPage, CompareLoansPage])('shows source link and date without invented amounts from incomplete profile', async (load) => {
        vi.mocked(listLoanProviders).mockResolvedValue([lender] as unknown as Awaited<ReturnType<typeof listLoanProviders>>);
        const html = renderToStaticMarkup(await load());
        expect(html).toContain(lender.sourceUrl);
        expect(html).toContain('Recorded identity evidence only');
        expect(html).toContain('2026-12-26');
        expect(html).toContain('Loan terms not verified');
        expect(html).not.toContain('undefined%');
        expect(html).not.toContain('calculator?rate=');
    });
    it('renders the identity-only profile with explicit missing-term and eligibility content', async () => {
        vi.mocked(getLoanProvider).mockResolvedValue({ provider: lender, products: [] } as unknown as Awaited<ReturnType<typeof getLoanProvider>>);
        const html = renderToStaticMarkup(await LoanProviderPage({ params: Promise.resolve({ providerSlug: lender.slug }) }));
        expect(html).toContain(lender.sourceUrl);
        expect(html).toContain('No loan rates, amounts, fees');
        expect(html).toContain('Eligibility is not recorded');
        expect(html).toContain('identity and education-loan information only');
        expect(html).not.toContain('0 months');
    });
});
