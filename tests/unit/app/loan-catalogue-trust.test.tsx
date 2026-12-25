import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EducationLoansPage from '@/app/(public)/education-loans/page';
import CompareLoansPage from '@/app/(public)/education-loans/compare/page';
import { getLoanProvider, listLoanProviders } from '@/services/finance.service';
import LoanProviderPage, { generateMetadata } from '@/app/(public)/education-loans/[providerSlug]/page';
import { LOAN_PROVIDER_SEEDS } from '@/db/seeds/data/finance.data';

vi.mock('@/services/finance.service', () => ({ listLoanProviders: vi.fn(), getLoanProvider: vi.fn() }));
const real = { _id: 'real', name: 'Reviewed catalogue lender', slug: 'real-bank', providerType: 'Public Bank', summary: 'Editorial profile', documentsRequired: [], faqs: [], interestRateMin: 0, coversAbroad: false };
const demo = { _id: 'demo', ...LOAN_PROVIDER_SEEDS[0], documentsRequired: [], faqs: [] };

describe('loan catalogue public rendering', () => {
    beforeEach(() => {
        vi.mocked(listLoanProviders).mockResolvedValue([demo, real] as unknown as Awaited<ReturnType<typeof listLoanProviders>>);
    });
    it.each([EducationLoansPage, CompareLoansPage])('withholds exact synthetic provider even if stale service cache returns it', async (load) => {
        const html = renderToStaticMarkup(await load());
        expect(html).not.toContain(demo.name);
        expect(html).not.toContain('undefined%');
        expect(html).not.toContain('calculator?rate=');
        expect(html).toContain(real.name);
        expect(html).toContain('Structured lender source and effective date are not recorded');
        expect(html).toContain('Min recorded: 0%; max not recorded');
    });
    it('blocks a direct fake provider detail and metadata', async () => {
        vi.mocked(getLoanProvider).mockResolvedValue({ provider: demo, products: [] } as unknown as Awaited<ReturnType<typeof getLoanProvider>>);
        const params = Promise.resolve({ providerSlug: demo.slug });
        await expect(LoanProviderPage({ params })).rejects.toThrow();
        const meta = await generateMetadata({ params });
        expect(meta.title).toContain('Lender not found');
    });
    it('retains genuine editorial profile with unknown terms rather than inferred false or zero', async () => {
        vi.mocked(getLoanProvider).mockResolvedValue({ provider: real, products: [] } as unknown as Awaited<ReturnType<typeof getLoanProvider>>);
        const html = renderToStaticMarkup(await LoanProviderPage({ params: Promise.resolve({ providerSlug: real.slug }) }));
        expect(html).toContain(real.name);
        expect(html).toContain('Not confirmed');
        expect(html).toContain('Not recorded');
        expect(html).not.toMatch(/undefined%|0 months|Apply with help/);
    });
});
