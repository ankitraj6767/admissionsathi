// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DirectoryMobileJump } from '@/components/shared/directory-mobile-jump';
import { FilterPanel } from '@/components/shared/filter-panel';

const push=vi.hoisted(()=>vi.fn());
vi.mock('next/navigation',()=>({useRouter:()=>({push}),useSearchParams:()=>new URLSearchParams('q=engineering&feeMax=0&page=3')}));
beforeEach(()=>push.mockReset());
afterEach(cleanup);

describe('mobile directory jump',()=>{
    it.each(['colleges','courses','exams'])('moves focus to the one actual %s filter trigger without navigation',base=>{
        const targetId=base+'-directory-controls';
        render(<>
            <DirectoryMobileJump targetId={targetId}/>
            <div id={targetId} tabIndex={-1} role="group" aria-label="Filters and results">
                <FilterPanel basePath={'/'+base} groups={[]}/>
            </div>
        </>);
        const jump=screen.getByRole('button',{name:'Jump to filters & results'});
        const target=screen.getByRole('group',{name:'Filters and results'});
        const filter=screen.getByRole('button',{name:'Filters'});
        const scroll=vi.fn();
        Object.defineProperty(target,'scrollIntoView',{value:scroll});
        const href=window.location.href,historyLength=window.history.length;
        expect(jump).toHaveClass('lg:hidden','min-h-11');
        expect(screen.getAllByRole('button',{name:'Filters'})).toHaveLength(1);
        fireEvent.click(jump);
        expect(filter).toHaveFocus();
        expect(scroll).toHaveBeenCalledExactlyOnceWith({behavior:'instant',block:'start',inline:'nearest'});
        expect(window.location.href).toBe(href);
        expect(window.history.length).toBe(historyLength);
        expect(push).not.toHaveBeenCalled();
        expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    it('focuses and scrolls the stable group when the mobile filter is still suspended',()=>{
        render(<><DirectoryMobileJump targetId="waiting"/><div id="waiting" tabIndex={-1} role="group" aria-label="Loading filters"/></>);
        const target=screen.getByRole('group',{name:'Loading filters'});
        const scroll=vi.fn();Object.defineProperty(target,'scrollIntoView',{value:scroll});
        fireEvent.click(screen.getByRole('button',{name:'Jump to filters & results'}));
        expect(target).toHaveFocus();
        expect(scroll).toHaveBeenCalledOnce();
        expect(push).not.toHaveBeenCalled();
    });
});
