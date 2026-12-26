// @vitest-environment jsdom
import { act, cleanup, render, renderHook, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
const mocks=vi.hoisted(()=>({track:vi.fn()}));
vi.mock('@/lib/analytics/client',()=>({track:mocks.track}));
import { COMPARE_STORAGE_KEY, useComparison } from '@/hooks/use-comparison';

function Card({ index }: { index: number }) {
    const tray = useComparison();
    return <output data-testid={'tray-'+index}>{tray.ready?'ready':'loading'}:{tray.slugs.join(',')}</output>;
}
function Directory({count=12}:{count?:number}){
    return <>{Array.from({length:count},(_,index)=><Card key={index} index={index}/>)}</>;
}
beforeEach(()=>{localStorage.clear();mocks.track.mockClear();});
afterEach(()=>{cleanup();vi.restoreAllMocks();});

describe('shared comparison external store',()=>{
    it('hydrates twelve cards with one storage read and listener pair, and cleans up on exit',()=>{
        localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(['first-college']));
        const get=vi.spyOn(Storage.prototype,'getItem');
        const listen=vi.spyOn(window,'addEventListener');
        const unlisten=vi.spyOn(window,'removeEventListener');
        const page=render(<Directory/>);
        for(let n=0;n<12;n++)expect(screen.getByTestId('tray-'+n)).toHaveTextContent('ready:first-college');
        expect(get.mock.calls.filter(([key])=>key===COMPARE_STORAGE_KEY)).toHaveLength(1);
        for(const event of ['storage','as_compare_changed'])expect(listen.mock.calls.filter(([type])=>type===event)).toHaveLength(1);
        page.unmount();
        for(const event of ['storage','as_compare_changed'])expect(unlisten.mock.calls.filter(([type])=>type===event)).toHaveLength(1);
        expect(mocks.track).not.toHaveBeenCalled();
    });
    it('shares one cross-tab refresh and re-reads after the last consumer has unmounted',()=>{
        localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(['first-college']));
        const page=render(<Directory/>);
        const get=vi.spyOn(Storage.prototype,'getItem');
        act(()=>{
            localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(['updated-college']));
            window.dispatchEvent(new StorageEvent('storage',{key:COMPARE_STORAGE_KEY}));
        });
        for(let n=0;n<12;n++)expect(screen.getByTestId('tray-'+n)).toHaveTextContent('ready:updated-college');
        expect(get.mock.calls.filter(([key])=>key===COMPARE_STORAGE_KEY)).toHaveLength(1);
        expect(mocks.track).not.toHaveBeenCalled();
        page.unmount();
        localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(['later-college']));
        get.mockClear();
        render(<Directory count={3}/>);
        expect(screen.getByTestId('tray-0')).toHaveTextContent('ready:later-college');
        expect(get.mock.calls.filter(([key])=>key===COMPARE_STORAGE_KEY)).toHaveLength(1);
    });
    it('preserves per-consumer limits, latest unseen data, no-op identity, and count-only analytics',()=>{
        localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(['first-college']));
        const directory=render(<Directory count={3}/>);
        const full=renderHook(()=>useComparison(4));
        const small=renderHook(()=>useComparison(2));
        const first=full.result.current.slugs;
        act(()=>window.dispatchEvent(new StorageEvent('storage',{key:COMPARE_STORAGE_KEY})));
        expect(full.result.current.slugs).toBe(first);
        // No event yet: the explicit add action must reconcile current storage.
        localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(['first-college','second-college']));
        act(()=>{expect(small.result.current.add('third-college').ok).toBe(false);});
        expect(small.result.current.slugs).toEqual(['first-college','second-college']);
        act(()=>{expect(full.result.current.add('third-college')).toEqual({ok:true});});
        expect(screen.getByTestId('tray-0')).toHaveTextContent('ready:first-college,second-college,third-college');
        expect(mocks.track).toHaveBeenCalledExactlyOnceWith({name:'college_compare',properties:{count:3}});
        act(()=>{expect(full.result.current.add('third-college')).toEqual({ok:true});});
        expect(mocks.track).toHaveBeenCalledTimes(1);
        expect(JSON.stringify(mocks.track.mock.calls)).not.toContain('third-college');
        const get=vi.spyOn(Storage.prototype,'getItem');
        act(()=>{expect(full.result.current.toggle('third-college')).toEqual({ok:true});});
        expect(full.result.current.slugs).toEqual(['first-college','second-college']);
        expect(get.mock.calls.filter(([key])=>key===COMPARE_STORAGE_KEY)).toHaveLength(1);
        expect(mocks.track).toHaveBeenCalledTimes(1);
        directory.unmount();
    });
    it('always server-renders an anonymous empty snapshot even while the browser has selection',()=>{
        localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(['private-browser-selection']));
        render(<Directory count={1}/>);
        expect(screen.getByTestId('tray-0')).toHaveTextContent('ready:private-browser-selection');
        const get=vi.spyOn(Storage.prototype,'getItem');
        const html=renderToString(<Directory count={2}/>);
        expect(html).not.toContain('private-browser-selection');
        expect(html.replace(/<!--.*?-->/g,'')).toContain('loading:');
        expect(get.mock.calls.filter(([key])=>key===COMPARE_STORAGE_KEY)).toHaveLength(0);
    });
});
