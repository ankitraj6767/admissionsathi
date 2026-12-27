// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CourseStreamShortcuts } from '@/components/courses/course-stream-shortcuts';

const mocks = vi.hoisted(()=>({query:'q=physics&category=science&feeMax=0&page=3',pendingQuery:null as string|null,push:vi.fn(),navigate:vi.fn(),scope:true}));
vi.mock('next/navigation',()=>({useSearchParams:()=>new URLSearchParams(mocks.query),useRouter:()=>({push:mocks.push})}));
vi.mock('@/components/shared/directory-query-scope',()=>({useDirectoryQueryScope:()=>mocks.scope?({optimisticQuery:mocks.pendingQuery,pending:mocks.pendingQuery!==null,navigate:mocks.navigate}):null}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,onClick,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props} onClick={event=>{onClick?.(event); if(!event.defaultPrevented) mocks.push('native',href,event.button,event.ctrlKey,event.metaKey,event.shiftKey,event.altKey);event.preventDefault();}}>{children}</a>}));
const categories=[{label:'Engineering',value:'engineering'},{label:'Science',value:'science'}];
function Shortcuts(){return <CourseStreamShortcuts categories={categories} initialParams={{category:'representative'}}/>;}
beforeEach(()=>{
    mocks.query='q=physics&category=science&feeMax=0&page=3';mocks.pendingQuery=null;mocks.scope=true;mocks.push.mockReset();
    mocks.navigate.mockReset().mockImplementation((params:URLSearchParams,push:(href:string)=>void)=>{mocks.pendingQuery=params.toString();push('/courses?'+params.toString());});
});
afterEach(cleanup);

describe('course stream shortcuts share pending filter context',()=>{
    it('composes rapid stream changes with pending sort/filter and resets page',()=>{
        mocks.pendingQuery='q=physics&category=science&level=Postgraduate&feeMax=0&sort=name-asc&page=3';
        const {rerender}=render(<Shortcuts/>);
        expect(screen.getByRole('navigation',{name:'Browse courses by stream'})).toHaveAttribute('aria-busy','true');
        const engineering=screen.getByRole('link',{name:'Engineering'});
        expect(engineering).toHaveAttribute('href','/courses?q=physics&category=engineering&level=Postgraduate&feeMax=0&sort=name-asc');
        fireEvent.click(engineering);
        expect(mocks.push).toHaveBeenLastCalledWith('/courses?q=physics&category=engineering&level=Postgraduate&feeMax=0&sort=name-asc',{scroll:false});
        rerender(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Remove stream: Engineering'})).toBeInTheDocument();
        fireEvent.click(screen.getByRole('link',{name:'Remove stream: Engineering'}));
        expect(mocks.push).toHaveBeenLastCalledWith('/courses?q=physics&level=Postgraduate&feeMax=0&sort=name-asc',{scroll:false});
    });
    it.each([{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{button:1}])('preserves modified/native anchor clicks (%o)',modifiers=>{
        render(<Shortcuts/>); const link=screen.getByRole('link',{name:'Engineering'});
        fireEvent.click(link,modifiers);
        expect(mocks.navigate).not.toHaveBeenCalled();expect(mocks.push.mock.calls[0]?.[0]).toBe('native');
    });
    it('keeps direct links native without a matching scope, follows URL on back/forward, and clears an off-list selected stream',()=>{
        mocks.scope=false; mocks.query='q=physics&category=other&sort=fee-low&page=2';
        const {rerender}=render(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Clear stream'})).toHaveAttribute('href','/courses?q=physics&sort=fee-low');
        fireEvent.click(screen.getByRole('link',{name:'Clear stream'})); expect(mocks.navigate).not.toHaveBeenCalled();
        mocks.query='q=physics&category=science&sort=fee-low';rerender(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Remove stream: Science'})).toBeInTheDocument();
        expect(screen.queryByRole('link',{name:'Clear stream'})).not.toBeInTheDocument();
    });
    it('preserves an exact zero fee via committed and pending URL states without adding count claims',()=>{
        mocks.query='q=physics&category=engineering&feeMax=0';const {rerender}=render(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Science'})).toHaveAttribute('href','/courses?q=physics&category=science&feeMax=0');
        mocks.query='';mocks.pendingQuery='feeMax=0&level=Postgraduate';rerender(<Shortcuts/>);
        expect(screen.getByRole('link',{name:'Engineering'})).toHaveAttribute('href','/courses?level=Postgraduate&feeMax=0&category=engineering');
        expect(screen.queryByText(/Counts are recorded/)).not.toBeInTheDocument();
    });
});
