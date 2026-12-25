// @vitest-environment jsdom
import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import CollegeMatchPage from '@/app/(public)/college-match/page';
import { EMPTY_MATCH_OPTIONS, EMPTY_MATCH_PREFERENCES } from '@/lib/college-match';

const mocks=vi.hoisted(()=>({load:vi.fn()}));
vi.mock('@/services/college-match.service',()=>({getCollegeMatchPageData:mocks.load}));
vi.mock('@/components/match/college-match-wizard',()=>({CollegeMatchWizard:()=> <form aria-label="Matcher preferences"/>}));
vi.mock('@/components/match/college-match-results',()=>({CollegeMatchResults:()=> <div>Published results</div>}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href}>{children}</a>}));
vi.mock('@/lib/seo/json-ld',()=>({JsonLd:()=>null,buildBreadcrumbJsonLd:()=>({})}));

describe('college match page outage vs usable catalogue',()=>{
    it('does not expose empty fake preference choices on reference outage and offers retry',async()=>{
        mocks.load.mockResolvedValue({query:{preferences:{...EMPTY_MATCH_PREFERENCES,state:'delhi'},submitted:true,page:2,issues:[]},options:EMPTY_MATCH_OPTIONS,issues:[],result:null,unavailable:true});
        render(await CollegeMatchPage({searchParams:Promise.resolve({state:'delhi'})}));
        expect(screen.getByRole('heading',{name:'College catalogue temporarily unavailable'})).toBeInTheDocument();
        expect(screen.getByRole('button',{name:'Retry this request'})).toBeInTheDocument();
        expect(screen.queryByRole('form',{name:'Matcher preferences'})).toBeNull();
        expect(screen.queryByText('Published results')).toBeNull();
    });
    it('keeps the editable form when reference data is available but final match failed',async()=>{
        mocks.load.mockResolvedValue({query:{preferences:EMPTY_MATCH_PREFERENCES,submitted:true,page:1,issues:[]},options:{...EMPTY_MATCH_OPTIONS,states:[{value:'delhi',label:'Delhi'}]},issues:[],result:null,unavailable:true});
        render(await CollegeMatchPage({searchParams:Promise.resolve({run:'1'})}));
        expect(screen.getByRole('form',{name:'Matcher preferences'})).toBeInTheDocument();
        expect(screen.getByRole('button',{name:'Retry this request'})).toBeInTheDocument();
        expect(screen.queryByText('Published results')).toBeNull();
    });
});
