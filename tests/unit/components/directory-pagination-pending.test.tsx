// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const m=vi.hoisted(()=>({pending:false,scopePath:'/colleges',nav:vi.fn()}));
vi.mock('@/components/shared/directory-query-scope',()=>({useDirectoryQueryScope:(path:string)=>path===m.scopePath?{pending:m.pending}:null}));
import { DirectoryPaginationPending } from '@/components/shared/directory-pagination-pending';
import { Pagination } from '@/components/shared/pagination';
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=><a href={href} {...props} onClick={event=>{m.nav({href,modified:event.ctrlKey||event.metaKey||event.shiftKey||event.altKey,button:event.button});event.preventDefault();}}>{children}</a>}));
const fixture=(basePath='/colleges')=><DirectoryPaginationPending basePath={basePath}><Pagination basePath={basePath} params={{q:'engineering',ownership:'old'}} page={3} totalPages={8} total={192} pageSize={24}/></DirectoryPaginationPending>;
describe('pending directory page window',()=>{
    beforeEach(()=>{m.pending=false;m.scopePath='/colleges';m.nav.mockReset();});
    it('retains exact real href and guards ordinary mouse/keyboard activation only while updating results',()=>{
        const {rerender}=render(fixture());
        const next=screen.getByRole('link',{name:'Next page'});
        expect(next).toHaveAttribute('href','/colleges?q=engineering&ownership=old&page=4');
        fireEvent.click(next);
        expect(m.nav).toHaveBeenCalledTimes(1);
        m.pending=true;rerender(fixture());
        expect(screen.getByRole('status')).toHaveTextContent('Page links will be ready');
        fireEvent.click(next,{button:0});
        // Keyboard activation dispatches an ordinary click with detail zero.
        fireEvent.click(next,{button:0,detail:0});
        expect(m.nav).toHaveBeenCalledTimes(1);
        expect(next).toHaveAttribute('href','/colleges?q=engineering&ownership=old&page=4');
        m.pending=false;rerender(fixture());
        fireEvent.click(next);expect(m.nav).toHaveBeenCalledTimes(2);
        expect(screen.queryByRole('status')).toBeNull();
    });
    it.each(['ctrlKey','metaKey','shiftKey','altKey'])('retains native %s committed link behavior while pending',modifier=>{
        m.pending=true;render(fixture());
        fireEvent.click(screen.getByRole('link',{name:'Next page'}),{[modifier]:true,button:0});
        expect(m.nav).toHaveBeenCalledExactlyOnceWith({href:'/colleges?q=engineering&ownership=old&page=4',modified:true,button:0});
    });
    it('does not block middle activation or other directory scope',()=>{
        m.pending=true;const {rerender}=render(fixture());
        fireEvent.click(screen.getByRole('link',{name:'Next page'}),{button:1});
        expect(m.nav).toHaveBeenCalledTimes(1);
        rerender(fixture('/courses'));
        fireEvent.click(screen.getByRole('link',{name:'Next page'}));expect(m.nav).toHaveBeenCalledTimes(2);
    });
});
