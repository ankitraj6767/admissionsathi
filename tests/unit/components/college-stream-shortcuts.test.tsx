// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollegeFacetShortcuts } from '@/components/colleges/college-facet-shortcuts';

const mocks = vi.hoisted(()=>({query:'q=college&state=delhi&category=law&page=3',pendingQuery:null as string|null,push:vi.fn(),navigate:vi.fn(),scope:true}));
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(mocks.query),useRouter:()=>({push:mocks.push})}));
vi.mock('@/components/shared/directory-query-scope',()=>({useDirectoryQueryScope:()=>mocks.scope?({optimisticQuery:mocks.pendingQuery,pending:mocks.pendingQuery!==null,navigate:mocks.navigate}):null}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,onClick,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props} onClick={event=>{onClick?.(event); if(!event.defaultPrevented) mocks.push('native',href,event.button,event.ctrlKey,event.metaKey,event.shiftKey,event.altKey);event.preventDefault();}}>{children}</a>}));
const categories=[{label:'Engineering',value:'engineering',count:2},{label:'Law',value:'law',count:3}];
function Shortcuts(){return <CollegeFacetShortcuts categories={categories} initialParams={{category:'representative'}} showCounts/>;}
beforeEach(()=>{
    mocks.query='q=college&state=delhi&category=law&page=3';mocks.pendingQuery=null;mocks.scope=true;mocks.push.mockReset();
    mocks.navigate.mockReset().mockImplementation((params:URLSearchParams,push:(href:string)=>void)=>{mocks.pendingQuery=params.toString();push('/colleges?'+params.toString());});
});
afterEach(cleanup);

describe('college stream shortcuts share pending filter context',()=>{
    it('composes rapid stream changes with pending sort/filter and resets page',()=>{
        mocks.pendingQuery='q=college&state=delhi&category=law&ownership=Government&sort=name-asc&page=3';
        const {rerender}=render(<Shortcuts/>);
        expect(screen.getByRole('navigation',{name:'Browse colleges by stream'})).toHaveAttribute('aria-busy','true');
        const engineering=screen.getByRole('link',{name:'Engineering 2'});
        expect(engineering).toHaveAttribute('href','/colleges?q=college&state=delhi&category=engineering&ownership=Government&sort=name-asc');
        fireEvent.click(engineering);
        expect(mocks.push).toHaveBeenLastCalledWith('/colleges?q=college&state=delhi&category=engineering&ownership=Government&sort=name-asc',{scroll:false});
        rerender(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Remove stream: Engineering'})).toBeInTheDocument();
        fireEvent.click(screen.getByRole('link',{name:'Remove stream: Engineering'}));
        expect(mocks.push).toHaveBeenLastCalledWith('/colleges?q=college&state=delhi&ownership=Government&sort=name-asc',{scroll:false});
    });
    it.each([{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{button:1}])('preserves modified/native anchor clicks (%o)',modifiers=>{
        render(<Shortcuts/>); const link=screen.getByRole('link',{name:'Engineering 2'});
        fireEvent.click(link,modifiers);
        expect(mocks.navigate).not.toHaveBeenCalled();expect(mocks.push.mock.calls[0]?.[0]).toBe('native');
    });
    it('keeps direct links native without a matching scope, follows URL on back/forward, and clears an off-list selected stream',()=>{
        mocks.scope=false; mocks.query='q=college&category=other&sort=fee-low&page=2';
        const {rerender}=render(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Clear stream'})).toHaveAttribute('href','/colleges?q=college&sort=fee-low');
        fireEvent.click(screen.getByRole('link',{name:'Clear stream'})); expect(mocks.navigate).not.toHaveBeenCalled();
        mocks.query='q=college&category=law&sort=fee-low';rerender(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Remove stream: Law'})).toBeInTheDocument();
        expect(screen.queryByRole('link',{name:'Clear stream'})).not.toBeInTheDocument();
    });
    it('suppresses global counts for committed or pending exact course context',()=>{
        mocks.query='course=btech&category=engineering';const {rerender}=render(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Law'})).toBeInTheDocument();
        expect(screen.queryByText(/Counts are recorded/)).not.toBeInTheDocument();
        mocks.query='';mocks.pendingQuery='course=btech';rerender(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Engineering'})).toBeInTheDocument();
        expect(screen.queryByText(/Counts are recorded/)).not.toBeInTheDocument();
    });
});
