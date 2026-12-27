// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CollegeFacetShortcuts } from '@/components/colleges/college-facet-shortcuts';
import { CollegeCard } from '@/components/colleges/college-card-view';
import { Pagination } from '@/components/shared/pagination';
const location=vi.hoisted(()=>({query:'q=engineering&exam=jee-main&state=delhi&category=law&sort=fee-low&page=2'}));
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(location.query),useRouter:()=>({push:vi.fn()})}));
vi.mock('@/components/colleges/college-card-actions',()=>({CollegeCardActions:()=> <button type="button">Compare</button>}));

describe('college directory UX',()=>{
    it('uses the real URL for stream changes, preserves active context and resets page',()=>{
        render(<CollegeFacetShortcuts categories={[{label:'Engineering',value:'engineering',count:2},{label:'Law',value:'law',count:3}]} initialParams={{category:'representative',page:'99'}} showCounts />);
        const nav=screen.getByRole('navigation',{name:'Browse colleges by stream'});
        expect(within(nav).getByRole('link',{name:'Engineering 2'})).toHaveAttribute('href','/colleges?q=engineering&state=delhi&category=engineering&exam=jee-main&sort=fee-low');
        expect(within(nav).getByRole('link',{name:'Remove stream: Law'})).toHaveAttribute('href','/colleges?q=engineering&state=delhi&exam=jee-main&sort=fee-low');
    });
    it('preserves exact zero, non-INR and unknown currencies with one public profile destination',()=>{
        const college={id:'id',name:'College',slug:'college',cityName:'Delhi',stateName:'Delhi',ownership:'Government',approvals:[],accreditation:[],feeMin:0,feeCurrency:'USD',rating:0,ratingCount:0,nirfRank:12,nirfYear:2025,placementPercentage:0};
        const {rerender,container}=render(<CollegeCard college={college}/>);
        expect(screen.getByText(/US\$0|\$0/)).toBeInTheDocument();
        const fee=screen.getByText('Recorded annual fee (from)').parentElement!;
        expect(fee).toHaveClass('col-span-2','sm:col-span-1');
        expect(fee.querySelector('dd')).toHaveClass('text-sm','sm:text-xs');
        expect(screen.getByText('Recorded average package').parentElement).not.toHaveClass('col-span-2');
        expect(screen.getByText('Recorded placement rate').parentElement).not.toHaveClass('col-span-2');
        expect(screen.getByText('0%')).toBeInTheDocument();
        expect(screen.getByText('NIRF Overall #12 · 2025')).toBeInTheDocument();
        expect(container.querySelectorAll('a[href="/colleges/college"]')).toHaveLength(1);
        rerender(<CollegeCard college={{...college,feeCurrency:undefined,nirfYear:undefined}}/>);
        expect(screen.getByText('0 (currency not recorded)')).toBeInTheDocument();
        expect(screen.getByText('NIRF Overall #12 · year not recorded')).toBeInTheDocument();
    });
    it('offers an available page without claiming an impossible range when totalPages changes',()=>{
        render(<Pagination basePath="/colleges" params={{q:'law',page:'99'}} page={99} totalPages={2} total={18} pageSize={12}/>);
        expect(screen.getByText(/This page is no longer available/)).toBeInTheDocument();
        expect(screen.getByRole('link',{name:'First page'})).toHaveAttribute('href','/colleges?q=law');
        expect(screen.getByRole('link',{name:'Last available page'})).toHaveAttribute('href','/colleges?q=law&page=2');
        expect(screen.queryByText(/Showing/)).toBeNull();
    });

    it('withholds stale stored ratings and unsupported image URLs, distinguishes actual zero and approved counts',()=>{
        const base={id:'id',name:'College',slug:'college',cityName:'Delhi',stateName:'Delhi',ownership:'Government',approvals:[],accreditation:[],rating:4.9,ratingCount:800,logoUrl:'https://unsupported.example/logo.png',averagePackage:100000,placementYear:2025};
        const {rerender,container}=render(<CollegeCard college={base}/>);
        expect(screen.getByText('Approved review summary unavailable')).toBeInTheDocument();
        expect(container.querySelector('img')?.getAttribute('src')).not.toContain('unsupported.example');
        expect(screen.getByText(/Placement reporting: 2025/)).toBeInTheDocument();
        rerender(<CollegeCard college={{...base,reviewStatus:'approved',ratingCount:0,rating:undefined}}/>);
        expect(screen.getByText('No published reviews')).toBeInTheDocument();
        rerender(<CollegeCard college={{...base,reviewStatus:'approved',ratingCount:2,rating:4.5}}/>);
        expect(screen.queryByText('Approved review summary unavailable')).not.toBeInTheDocument();
        expect(screen.queryByText('No published reviews')).not.toBeInTheDocument();
        expect(container.textContent).toContain('4.5');
    });
});
