import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import EducationLoansPage from '@/app/(public)/education-loans/page';
import CompareLoansPage from '@/app/(public)/education-loans/compare/page';
import { listLoanProviders } from '@/services/finance.service';
import { readLoanCatalogue } from '@/lib/finance/loan-catalogue-read';
import { markReadFailure } from '@/lib/db-read-context';
import { LOAN_PROVIDER_SEEDS } from '@/db/seeds/data/finance.data';
import references from '../../../data/verified/loan-providers-1.json';

vi.mock('@/services/finance.service', () => ({ listLoanProviders: vi.fn() }));

const fixtures = (rows: unknown[]) => rows as Awaited<ReturnType<typeof listLoanProviders>>;

describe('official source-only loan references', () => {
    beforeEach(() => vi.mocked(listLoanProviders).mockReset());
    it('shows all reviewed official identity-only references for confirmed empty catalogue', async () => {
        vi.mocked(listLoanProviders).mockResolvedValue([]);
        const html = renderToStaticMarkup(await EducationLoansPage());
        expect(html).toContain('No non-demonstration lender profiles published');
        expect(html).toContain('Official lender information references');
        expect(html).toContain('not stored lender profiles or comparison offers');
        expect(html).toContain(references.classificationSource);
        expect(html).toContain(references.retrievedOn);
        expect(html).toContain('Issuer-indexed link; direct automated page retrieval was unavailable at review');
        for (const row of references.providers) {
            expect(html).toContain(row.name);
            expect(html).toContain(row.sourceUrl);
            expect(html).not.toContain('/education-loans/' + row.slug);
        }
        expect(html).not.toContain('Compare all');
        expect(html).not.toContain('calculator?rate=');
        expect(html).not.toContain('"@type":"ItemList"');
        expect(html).not.toMatch(/undefined%|₹[\d,]+/);
    });
    it('distinguishes unavailable data from a confirmed empty catalogue', async () => {
        vi.mocked(listLoanProviders).mockImplementation(async () => {
            markReadFailure();
            return [];
        });
        const html = renderToStaticMarkup(await EducationLoansPage());
        expect(html).toContain('Catalogue lender profiles temporarily unavailable');
        expect(html).toContain('We could not confirm current catalogue availability');
        expect(html).toContain('Official lender information references');
        expect(html).not.toContain('0 catalogue lender profiles');
        expect(html).not.toContain('No non-demonstration lender profiles published');
    });
    it('filters exact synthetic records before deciding whether to show fallback', async () => {
        vi.mocked(listLoanProviders).mockResolvedValue(fixtures([{ _id: 'demo', ...LOAN_PROVIDER_SEEDS[0] }]));
        const html = renderToStaticMarkup(await EducationLoansPage());
        expect(html).not.toContain(LOAN_PROVIDER_SEEDS[0].name);
        expect(html).toContain('Official lender information references');
    });
    it('keeps real admin profiles authoritative and never injects references into comparer', async () => {
        vi.mocked(listLoanProviders).mockResolvedValue(fixtures([{ _id: 'real', slug: 'reviewed-bank', name: 'Reviewed bank', providerType: 'Public Bank', summary: 'Recorded identity' }]));
        const html = renderToStaticMarkup(await EducationLoansPage());
        expect(html).toContain('Reviewed bank');
        expect(html).toContain('/education-loans/reviewed-bank');
        expect(html).not.toContain('Official lender information references');
        vi.mocked(listLoanProviders).mockResolvedValue([]);
        const comparison = renderToStaticMarkup(await CompareLoansPage());
        expect(comparison).not.toContain(references.providers[0].name);
        expect(comparison).not.toContain('Official lender information references');
    });
    it('does not catch programming or unexpected infrastructure exceptions as confirmed emptiness', async () => {
        const failure = new Error('unexpected failure');
        let rejected: unknown;
        try { await readLoanCatalogue(async () => { throw failure; }); } catch (error) { rejected = error; }
        expect(rejected).toBe(failure);
    });
});
