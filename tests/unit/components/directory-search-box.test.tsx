// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SearchBox } from '@/components/search/search-box';
import { HeaderSearch } from '@/components/search/header-search';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router, usePathname:()=>'/home' }));
const analytics=vi.hoisted(()=>({enabled:true,track:vi.fn()}));
vi.mock('@/lib/analytics/client', () => ({
    firstPartyAnalyticsEnabled: () => analytics.enabled,
    getAnonymousId: () => '',
    track: analytics.track,
}));

beforeEach(() => {
    router.push.mockReset();
    analytics.track.mockReset();analytics.enabled=true;
    window.history.replaceState({}, '', '/');
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true, json: async () => ({ groups: [], total: 0 }),
    }));
});
afterEach(() => vi.unstubAllGlobals());

it('submits a directory query against the actual public URL, not a shared static view', () => {
    window.history.replaceState({}, '', '/colleges?city=delhi&category=engineering&page=2');
    render(<SearchBox searchPath="/colleges" directoryParams={{ city: 'delhi', category: 'representative' }} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'technology' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/colleges?city=delhi&category=engineering&q=technology');
});

it('clears the applied keyword without dropping other filters', () => {
    window.history.replaceState({}, '', '/courses?q=law&level=Undergraduate&page=3');
    render(<SearchBox searchPath="/courses" initialQuery="law" />);
    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/courses?level=Undergraduate');
});

it('uses distinct listbox IDs when multiple search inputs are mounted', async () => {
    render(<><SearchBox ariaLabel="First search" /><SearchBox ariaLabel="Second search" /></>);
    const first = screen.getByRole('combobox', { name: 'First search' });
    const second = screen.getByRole('combobox', { name: 'Second search' });
    fireEvent.change(first, { target: { value: 'law' } });
    fireEvent.change(second, { target: { value: 'engineering' } });
    await waitFor(() => expect(screen.getAllByRole('listbox')).toHaveLength(2));
    const firstId = first.getAttribute('aria-controls');
    const secondId = second.getAttribute('aria-controls');
    expect(firstId).toBeTruthy();
    expect(secondId).toBeTruthy();
    expect(firstId).not.toBe(secondId);
});

it('does not select stale suggestions after a new query is typed', async () => {
    vi.useFakeTimers();
    try {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
            ok: true, json: async () => ({ groups: [{ type: 'course', label: 'Courses', hits: [{ type: 'course', id: '1', label: 'Law', url: '/courses/law' }] }], total: 1 }),
        }));
        render(<SearchBox />);
        const input = screen.getByRole('combobox');
        fireEvent.change(input, { target: { value: 'law' } });
        await act(async () => { await vi.advanceTimersByTimeAsync(261); });
        expect(screen.getByRole('option', { name: 'Law' })).toBeInTheDocument();
        fireEvent.keyDown(input, { key: 'ArrowDown' });
        expect(input.getAttribute('aria-activedescendant')).toBeTruthy();
        fireEvent.change(input, { target: { value: 'medicine' } });
        fireEvent.keyDown(input, { key: 'Enter' });
        expect(router.push).toHaveBeenCalledExactlyOnceWith('/search?q=medicine');
    } finally { vi.useRealTimers(); }
});

it('ignores a deferred old response after a newer query and uses the actual input at keydown', async () => {
    vi.useFakeTimers();
    try {
        let resolveOld!: (response: unknown)=>void;
        let resolveNew!: (response: unknown)=>void;
        const fetch = vi.fn()
            .mockReturnValueOnce(new Promise(resolve=>{resolveOld=resolve;}))
            .mockReturnValueOnce(new Promise(resolve=>{resolveNew=resolve;}));
        vi.stubGlobal('fetch',fetch);
        render(<SearchBox />);
        const input = screen.getByRole('combobox') as HTMLInputElement;
        fireEvent.change(input,{target:{value:'law'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        fireEvent.change(input,{target:{value:'medicine'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        expect(fetch).toHaveBeenCalledTimes(2);
        await act(async()=>resolveOld({ok:true,json:async()=>({groups:[{type:'course',label:'Courses',hits:[{type:'course',id:'law',label:'Law',url:'/courses/law'}]}],total:1})}));
        expect(screen.queryByRole('option',{name:'Law'})).toBeNull();
        await act(async()=>resolveNew({ok:true,json:async()=>({groups:[{type:'course',label:'Courses',hits:[{type:'course',id:'medicine',label:'Medicine',url:'/courses/medicine'}]}],total:1})}));
        expect(screen.getByRole('option',{name:'Medicine'})).toBeInTheDocument();
        fireEvent.keyDown(input,{key:'ArrowDown'});
        // Simulate the native field advancing before its React change render.
        input.value='nursing';
        fireEvent.keyDown(input,{key:'Enter'});
        expect(router.push).toHaveBeenCalledExactlyOnceWith('/search?q=nursing');
    } finally { vi.useRealTimers(); }
});

it('keeps only validated site-search scope and query rather than forwarding private URL baggage', () => {
    window.history.replaceState({}, '', '/search?q=previous&type=course&aid=private-id&email=student%40example.com');
    render(<SearchBox searchPath="/search" initialQuery="previous" directoryParams={{ q: 'previous', type: 'course' }} types={['course']} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'technology' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    const href = router.push.mock.calls[0][0];
    const parsed = new URL(href, 'https://site.example');
    expect(Object.fromEntries(parsed.searchParams)).toEqual({ q: 'technology', type: 'course' });
});

it('withholds unsafe or private suggestions and keeps keyboard selection on native public options', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true, json: async () => ({
            groups: [{ type: 'college', label: 'Suggested', hits: [
                { type:'college', id:'bad', label:'Private page', url:'/dashboard/profile', promoted:true },
                { type:'college', id:'encoded', label:'Encoded page', url:'/%2561dmin/leads', promoted:true },
                { type:'college', id:'safe', label:'College record', url:'/colleges/record' },
            ] }], total:3,
        }),
    }));
    render(<SearchBox />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value:'college' } });
    const option = await screen.findByRole('option',{name:'College record'});
    expect(option).toHaveAttribute('tabindex','-1');
    expect(screen.queryByRole('option',{name:'Private page'})).toBeNull();
    expect(screen.queryByRole('option',{name:'Encoded page'})).toBeNull();
    fireEvent.keyDown(input,{key:'ArrowDown'});
    expect(input.getAttribute('aria-activedescendant')).toBe(option.id);
    fireEvent.keyDown(input,{key:'Enter'});
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/colleges/record');
});

it('Escape closes suggestions without submitting and bounds query length', async () => {
    render(<SearchBox searchPath="/search" directoryParams={{type:'exam',private:'ignored'}} />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, {target:{value:'a'.repeat(120)}});
    expect(input).toHaveValue('a'.repeat(80));
    expect(input).toHaveAttribute('maxlength','80');
    fireEvent.keyDown(input,{key:'Escape'});
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(router.push).not.toHaveBeenCalled();
    fireEvent.keyDown(input,{key:'Enter'});
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/search?q='+'a'.repeat(80)+'&type=exam');
});


it('aborts A→B→A requests and does not render an old same-term response in the new epoch',async()=>{
    vi.useFakeTimers();
    try{
        let resolveOld!:(value:unknown)=>void;
        let resolveNew!:(value:unknown)=>void;
        const fetch=vi.fn().mockReturnValueOnce(new Promise(resolve=>{resolveOld=resolve;}))
            .mockReturnValueOnce(new Promise(resolve=>{resolveNew=resolve;}));
        vi.stubGlobal('fetch',fetch);
        render(<SearchBox/>);
        const input=screen.getByRole('combobox');
        fireEvent.change(input,{target:{value:'law'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        const originalSignal=fetch.mock.calls[0][1].signal as AbortSignal;
        fireEvent.change(input,{target:{value:'medicine'}});
        expect(originalSignal.aborted).toBe(true);
        fireEvent.change(input,{target:{value:'law'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        expect(fetch).toHaveBeenCalledTimes(2);
        await act(async()=>resolveOld({ok:true,json:async()=>({groups:[{type:'course',label:'Courses',hits:[{type:'course',id:'old',label:'Old law',url:'/courses/old-law'}]}],total:1})}));
        expect(screen.queryByRole('option',{name:'Old law'})).toBeNull();
        expect(screen.getByText('Finding matches…')).toBeInTheDocument();
        expect(analytics.track).not.toHaveBeenCalled();
        await act(async()=>resolveNew({ok:true,json:async()=>({groups:[{type:'course',label:'Courses',hits:[{type:'course',id:'new',label:'New law',url:'/courses/new-law'}]}],total:1})}));
        expect(screen.getByRole('option',{name:'New law'})).toBeInTheDocument();
        fireEvent.keyDown(input,{key:'ArrowDown'});
        fireEvent.keyDown(input,{key:'Enter'});
        expect(router.push).toHaveBeenCalledExactlyOnceWith('/courses/new-law');
    }finally{vi.useRealTimers();}
});

it('retries the same query explicitly and announces recovered suggestions without sending cookies/referrer',async()=>{
    vi.useFakeTimers();
    try{
        const fetch=vi.fn().mockResolvedValueOnce({ok:false}).mockResolvedValueOnce({
            ok:true,json:async()=>({groups:[{type:'college',label:'Colleges',hits:[{type:'college',id:'iit',label:'IIT Delhi',url:'/colleges/iit-delhi'}]}],total:1}),
        });
        vi.stubGlobal('fetch',fetch);
        render(<SearchBox/>);
        const input=screen.getByRole('combobox');
        fireEvent.change(input,{target:{value:'IIT Delhi'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        expect(screen.getByRole('status')).toHaveTextContent('Suggestions unavailable');
        expect(analytics.track).not.toHaveBeenCalled();
        const retry=screen.getByRole('button',{name:'Retry suggestions'});
        expect(retry.className).toContain('min-h-11');
        await act(async()=>{fireEvent.click(retry);});
        expect(fetch).toHaveBeenCalledTimes(2);
        for(const call of fetch.mock.calls){
            expect(call[0]).toBe('/api/search/suggest?q=IIT+Delhi');
            expect(call[1]).toMatchObject({credentials:'omit',referrerPolicy:'no-referrer',cache:'default'});
        }
        expect(screen.getByRole('option',{name:'IIT Delhi'})).toBeInTheDocument();
        expect(screen.getByRole('status')).toHaveTextContent('1 suggestion available');
        expect(input).toHaveFocus();
    }finally{vi.useRealTimers();}
});

it('keeps arbitrary query traffic and legacy logging requests out of browser cache and analytics free text',async()=>{
    vi.useFakeTimers();
    try{
        const fetch=vi.fn().mockResolvedValue({ok:true,json:async()=>({groups:[],total:0})});
        vi.stubGlobal('fetch',fetch);
        render(<SearchBox/>);
        const input=screen.getByRole('combobox');
        fireEvent.change(input,{target:{value:'student@example.org'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        expect(fetch.mock.calls[0][1]).toMatchObject({credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
        expect(analytics.track.mock.calls[0][0]).toMatchObject({properties:{term:'Other search'}});
        expect(JSON.stringify(analytics.track.mock.calls)).not.toContain('student@example.org');
        analytics.enabled=false;
        fireEvent.change(input,{target:{value:'IIT Delhi'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        expect(fetch.mock.calls[1][0]).toBe('/api/search/suggest?q=IIT+Delhi&log=1');
        expect(fetch.mock.calls[1][1]).toMatchObject({credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
    }finally{vi.useRealTimers();}
});

it('renders header modal suggestions in normal flow and supports two-stage Escape and restored focus',async()=>{
    vi.useFakeTimers();
    try{
        vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({groups:[{type:'course',label:'Courses',hits:[{type:'course',id:'law',label:'Law',url:'/courses/law'}]}],total:1})}));
        render(<HeaderSearch/>);
        const trigger=screen.getByRole('button',{name:'Search'});
        fireEvent.click(trigger);
        const dialog=screen.getByRole('dialog',{name:'Site search'});
        const input=screen.getByRole('combobox');
        expect(input).toHaveFocus();
        fireEvent.change(input,{target:{value:'law'}});
        await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
        const panel=screen.getByRole('listbox').closest('[data-search-panel]')!;
        expect(panel).toHaveAttribute('data-search-panel','inline');
        expect(panel.className).not.toContain('absolute');
        expect(dialog.contains(panel)).toBe(true);
        expect(screen.getByRole('button',{name:'Clear search'}).className).toContain('h-11 w-11');
        fireEvent.keyDown(input,{key:'Escape'});
        expect(screen.queryByRole('listbox')).toBeNull();
        expect(screen.getByRole('dialog',{name:'Site search'})).toBeTruthy();
        fireEvent.keyDown(input,{key:'Escape'});
        expect(screen.queryByRole('dialog',{name:'Site search'})).toBeNull();
        expect(trigger).toHaveFocus();
    }finally{vi.useRealTimers();}
});

it('submits the actual native input on Search button activation, not a lagging committed value',()=>{
    render(<SearchBox/>);
    const input=screen.getByRole('combobox') as HTMLInputElement;
    fireEvent.change(input,{target:{value:'law'}});
    input.value='medicine';
    fireEvent.click(screen.getByRole('button',{name:'Search'}));
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/search?q=medicine');
});


it('article directory search retains only recognized actual public filters and drops unrelated URL baggage',()=>{
    window.history.replaceState({},'', '/articles?category=Custom+topic&tag=careers&sort=popular&page=4&token=private&email=person%40example.invalid');
    render(<SearchBox searchPath="/articles" directoryParams={{category:'Representative'}}/>);
    const input=screen.getByRole('combobox');
    fireEvent.change(input,{target:{value:'application'}});
    fireEvent.keyDown(input,{key:'Enter'});
    const href=router.push.mock.calls[0][0];
    expect(Object.fromEntries(new URL(href,'https://site.invalid').searchParams)).toEqual({category:'Custom topic',tag:'careers',sort:'popular',q:'application'});
});
