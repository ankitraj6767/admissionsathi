// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
const mocks=vi.hoisted(()=>({detail:vi.fn(),states:vi.fn()}));
vi.mock('@/services/finance.service',()=>({getScholarship:mocks.detail}));
vi.mock('@/db/repositories/geo.repository',()=>({listStates:mocks.states}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:{href:string;children:ReactNode})=><a href={href}>{children}</a>}));
vi.mock('@/components/shared/page-header',()=>({PageHeader:({title,description,actions}:{title:string;description:string;actions:ReactNode})=><header><h1>{title}</h1><p>{description}</p>{actions}</header>}));
import ScholarshipDetailPage from '@/app/(public)/scholarships/[slug]/page';
import { markReadFailure } from '@/lib/db-read-context';
afterEach(()=>{cleanup();vi.resetAllMocks();});
const page=()=>ScholarshipDetailPage({params:Promise.resolve({slug:'actual'})});
it('shows source, recorded zero and exact scope separately from personal eligibility or award',async()=>{
    mocks.detail.mockResolvedValue({scholarship:{
        name:'Actual grant',slug:'actual',provider:'Recorded provider',providerType:'Government',benefitType:'Fixed Amount',amountMax:0,minPercentage:0,maxFamilyIncome:0,
        targetStates:['state1','state2'],targetLevels:[],targetCategories:[],documentsRequired:[],sourceUrl:'https://scholarships.gov.in/All-Scholarships',sourceRetrievedAt:new Date('2026-12-26'),sourceNote:'Reviewed provider schedule.',
        applicationUrl:'https://scholarships.gov.in/Students',
    },related:[]});
    mocks.states.mockResolvedValue([{_id:'state1',name:'Delhi'}]);
    render(await page());
    expect(screen.getByText('Listed benefit (not awarded)')).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();
    expect(screen.getByText('Reviewed provider schedule.')).toBeInTheDocument();
    expect(screen.getByText(/Delhi · 1 additional state reference/)).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Recorded source'})).toHaveAttribute('href','https://scholarships.gov.in/All-Scholarships');
    expect(screen.getByText(/Missing fields do not imply universal eligibility/)).toBeInTheDocument();
});
it('does not render a not-found diagnosis when public read fell back during outage',async()=>{
    mocks.detail.mockImplementation(async()=>{markReadFailure();return null;});
    render(await page());
    expect(screen.getByRole('heading',{name:'Scholarship currently unavailable'})).toBeInTheDocument();
    expect(screen.getByRole('link',{name:'Explore official sources'})).toHaveAttribute('href','/scholarship-finder');
});
