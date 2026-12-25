import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';
import LoanProviderPage from '@/app/(public)/education-loans/[providerSlug]/page';
import CompareLoansPage from '@/app/(public)/education-loans/compare/page';
const mocks=vi.hoisted(()=>({detail:vi.fn(),list:vi.fn()}));
vi.mock('@/services/finance.service',()=>({getLoanProvider:mocks.detail,listLoanProviders:mocks.list}));
const params=Promise.resolve({providerSlug:'actual-bank'});
afterEach(()=>vi.resetAllMocks());
it('reports a failed catalogue or detail read as unavailable, not confirmed empty or not found',async()=>{
    mocks.list.mockImplementation(async()=>{markReadFailure();return [];});
    mocks.detail.mockImplementation(async()=>{markReadFailure();return null;});
    const comparison=renderToStaticMarkup(await CompareLoansPage());
    expect(comparison).toContain('Catalogue lender profiles temporarily unavailable');
    expect(comparison).not.toContain('No non-demonstration lender profiles published');
    expect(renderToStaticMarkup(await LoanProviderPage({params}))).toContain('Lender profile temporarily unavailable');
});
it('renders actual fee note, security threshold and product periods, rejects credential-bearing apply link',async()=>{
    mocks.detail.mockResolvedValue({provider:{
        _id:'actual',name:'Actual bank',slug:'actual-bank',providerType:'Public Bank',processingFeeNote:'Product-specific charges',collateralRequiredAbove:200000.5,
        interestRateMin:0,applyUrl:'https://bank.in/apply?token=private-key',documentsRequired:[],faqs:[],
    },products:[{_id:'product',name:'Study loan',purpose:'Domestic Study',moratoriumMonths:0,tenureYearsMax:12,processingFeePercent:0,collateralFree:false}]});
    const html=renderToStaticMarkup(await LoanProviderPage({params}));
    expect(html).toContain('Product-specific charges');
    expect(html).toContain('₹2,00,000.50');
    expect(html).toContain('0 months');
    expect(html).toContain('12 years');
    expect(html).toContain('period not recorded');
    expect(html).toContain('No safe public application link recorded');
    expect(html).not.toContain('private-key');
});
