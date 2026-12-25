// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import type { LoanProviderDoc } from '@/db/models/finance.model';
import { publicLoanProfile } from '@/lib/finance/loan-public-profile';
import { LoanProviderCatalogue } from '@/components/finance/loan-provider-catalogue';
import { LoanProfileComparison } from '@/components/finance/loan-profile-comparison';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:ReactNode})=><a href={href}>{children}</a>}));
afterEach(cleanup);
const profile=(name:string,slug:string,patch:Partial<LoanProviderDoc>={})=>publicLoanProfile({name,slug,providerType:'Public Bank',...patch} as LoanProviderDoc);
const profiles=[
    profile('Zulu','zulu',{interestRateMin:8.25,maxLoanAmount:100000.05}),
    profile('Alpha','alpha',{interestRateMin:0,providerType:'Private Bank'}),
    profile('Identity','identity',{sourceUrl:'https://bank.in/info',sourceScope:'identity-only',sourceRetrievedAt:new Date('2026-12-26'),sourceNote:'Recorded lender information only, rates not verified.'}),
];
it('uses recorded fields to filter loaded profiles only, with clear empty recovery and no raw data leakage',()=>{
    render(<LoanProviderCatalogue profiles={profiles} available/>);
    expect(screen.getByText(/3 of 3 loaded catalogue profiles shown/)).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Recorded provider type'),{target:{value:'Private Bank'}});
    expect(screen.getByRole('link',{name:'Alpha'})).toBeInTheDocument();
    expect(screen.queryByRole('link',{name:'Zulu'})).not.toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Recorded information'),{target:{value:'identity'}});
    expect(screen.getByText('No loaded profiles match these filters')).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole('button',{name:'Clear filters'})[0]);
    expect(screen.getByRole('link',{name:'Identity'})).toBeInTheDocument();
    expect(JSON.stringify(publicLoanProfile({name:'Bank',slug:'bank',providerType:'Public Bank',applyUrl:'https://bank.in/?token=secret'} as LoanProviderDoc))).not.toContain('secret');
});
it('compares actual alphabetical term profiles, separates identity-only and does not reinsert cleared selections',()=>{
    render(<LoanProfileComparison profiles={profiles}/>);
    expect(screen.getByLabelText('Profile 1')).toHaveValue('alpha');
    expect(screen.getByLabelText('Profile 2')).toHaveValue('zulu');
    expect(screen.getByText('Recorded interest (%) · period not recorded')).toBeInTheDocument();
    expect(screen.getByText('Min recorded: 0%; max not recorded')).toBeInTheDocument();
    expect(screen.getByText('₹1,00,000.05')).toBeInTheDocument();
    const identity=screen.getByRole('region',{name:'Profiles without recorded financial terms'});
    expect(within(identity).getByRole('link',{name:'Identity'})).toBeInTheDocument();
    expect(within(identity).getByRole('link',{name:'Open recorded lender information source'})).toHaveAttribute('href','https://bank.in/info');
    fireEvent.change(screen.getByLabelText('Profile 1'),{target:{value:''}});
    fireEvent.change(screen.getByLabelText('Profile 2'),{target:{value:''}});
    expect(screen.getByText(/0 selected/)).toBeInTheDocument();
    expect(screen.queryByText('Min recorded: 0%; max not recorded')).not.toBeInTheDocument();
    expect(screen.getByText(/No default selection is added back automatically/)).toBeInTheDocument();
});
