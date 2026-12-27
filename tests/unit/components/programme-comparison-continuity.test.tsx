// @vitest-environment jsdom
import {cleanup,fireEvent,render,screen} from '@testing-library/react';
import {afterEach,describe,expect,it,vi} from 'vitest';
import {AddProgrammeFromComparison,CompareProgrammeButton,RemoveComparedProgramme} from '@/components/colleges/programme-comparison-selection';
import {PROGRAMME_COMPARE_STORAGE,programmeComparisonHref} from '@/lib/programme-comparison';

const {handled}=vi.hoisted(()=>({handled:vi.fn()}));
vi.mock('@/components/ui/intent-link',()=>({IntentLink:({href,children,onClick,...props}:React.AnchorHTMLAttributes<HTMLAnchorElement>)=>
    <a href={href} {...props} onClick={event=>{onClick?.(event);handled(href,event.defaultPrevented);event.preventDefault();}}>{children}</a>}));
const a='a'.repeat(24),b='b'.repeat(24),c='c'.repeat(24),d='d'.repeat(24),e='e'.repeat(24);
const labels={programmeName:'Exact B.Tech',institutionName:'Reviewed College'};
const tray=()=>sessionStorage.getItem(PROGRAMME_COMPARE_STORAGE);
const save=(ids:string[])=>sessionStorage.setItem(PROGRAMME_COMPARE_STORAGE,ids.join(','));
afterEach(()=>{cleanup();vi.restoreAllMocks();sessionStorage.clear();handled.mockClear();});

describe('exact programme comparison continuity and accessible controls',()=>{
    it('carries the authoritative selected IDs to same-tab browsing with no query propagation',()=>{
        save([c]);render(<AddProgrammeFromComparison ids={[a,b]}/>);
        const browse=screen.getByRole('link',{name:'Browse colleges for another programme'});
        expect(browse).toHaveAttribute('href','/colleges');
        fireEvent.click(browse);
        expect(tray()).toBe([a,b].join(','));
        expect(handled).toHaveBeenCalledWith('/colleges',false);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    it('prevents silent loss on a blocked write and gives deliberate browse-without-selection fallback',()=>{
        save([c]);vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked');});
        render(<AddProgrammeFromComparison ids={[a,b]}/>);
        fireEvent.click(screen.getByRole('link',{name:'Browse colleges for another programme'}));
        expect(handled).toHaveBeenLastCalledWith('/colleges',true);
        expect(screen.getByRole('alert')).toHaveTextContent('Your browser did not retain the comparison selection');
        expect(tray()).toBe(c);
        const fallback=screen.getByRole('link',{name:'Browse without carrying the selection'});
        expect(fallback).toHaveAttribute('href','/colleges');
        fireEvent.click(fallback);
        expect(handled).toHaveBeenLastCalledWith('/colleges',false);
    });
    it('treats a no-op storage write as failure and clears obsolete alert when authority changes',()=>{
        save([c]);vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>undefined);
        const {rerender}=render(<AddProgrammeFromComparison ids={[a,b]}/>);
        fireEvent.click(screen.getByRole('link',{name:'Browse colleges for another programme'}));
        expect(screen.getByRole('alert')).toBeInTheDocument();
        rerender(<AddProgrammeFromComparison ids={[a]}/>);
        expect(screen.queryByRole('alert')).not.toBeInTheDocument();
    });
    it('does not mutate the current browser tray for modified or middle-button browse/remove actions',()=>{
        save([c]);const set=vi.spyOn(Storage.prototype,'setItem');
        render(<><AddProgrammeFromComparison ids={[a,b]}/><RemoveComparedProgramme ids={[a,b]} id={a} {...labels}/></>);
        const browse=screen.getByRole('link',{name:'Browse colleges for another programme'});
        const remove=screen.getByRole('link',{name:'Remove this programme: Exact B.Tech at Reviewed College'});
        for(const event of [{ctrlKey:true},{metaKey:true},{shiftKey:true},{altKey:true},{button:1}]){
            fireEvent.click(browse,event);fireEvent.click(remove,event);
        }
        expect(set).not.toHaveBeenCalled();expect(tray()).toBe(c);
        expect(remove).toHaveAttribute('href',programmeComparisonHref([b]));
    });
    it('removes only the authoritative ID and makes a blocked tray update explicit with exact URL fallback',()=>{
        save([a,b]);const {rerender}=render(<RemoveComparedProgramme ids={[a,b]} id={a} {...labels}/>);
        fireEvent.click(screen.getByRole('link',{name:'Remove this programme: Exact B.Tech at Reviewed College'}));
        expect(tray()).toBe(b);
        expect(handled).toHaveBeenCalledWith(programmeComparisonHref([b]),false);
        rerender(<RemoveComparedProgramme ids={[b,c]} id={b} {...labels}/>);
        vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked');});
        fireEvent.click(screen.getByRole('link',{name:'Remove this programme: Exact B.Tech at Reviewed College'}));
        expect(handled).toHaveBeenLastCalledWith(programmeComparisonHref([c]),true);
        expect(screen.getByRole('alert')).toHaveTextContent('This tab’s comparison tray could not be updated');
        expect(screen.getByRole('link',{name:/Remove from comparison without saving/})).toHaveAttribute('href',programmeComparisonHref([c]));
        expect(tray()).toBe(b);
    });
    it('offers explicit single-programme comparison after read failure rather than silently discarding prior selection',()=>{
        const get=vi.spyOn(Storage.prototype,'getItem').mockImplementation(()=>{throw new Error('blocked');});
        const set=vi.spyOn(Storage.prototype,'setItem');
        render(<CompareProgrammeButton id={a} {...labels}/>);
        fireEvent.click(screen.getByRole('button',{name:'Compare programme: Exact B.Tech at Reviewed College'}));
        expect(get).toHaveBeenCalled();expect(set).not.toHaveBeenCalled();
        expect(screen.getByRole('alert')).toHaveTextContent('Previous selections may not carry');
        const fallback=screen.getByRole('link',{name:'Compare this programme alone'});
        expect(fallback).toHaveAttribute('href',programmeComparisonHref([a]));
        expect(fallback).toHaveAttribute('referrerpolicy','no-referrer');
    });
    it('fails closed for malformed browser tray values instead of forwarding arbitrary private text',()=>{
        sessionStorage.setItem(PROGRAMME_COMPARE_STORAGE,'not a public id; private note');
        const {container}=render(<CompareProgrammeButton id={a} {...labels}/>);
        fireEvent.click(screen.getByRole('button',{name:/Compare programme/}));
        expect(screen.getByRole('alert')).toHaveTextContent('could not be read');
        expect(screen.getByRole('link',{name:'Compare this programme alone'})).toHaveAttribute('href',programmeComparisonHref([a]));
        expect(container.innerHTML).not.toContain('private note');
    });
    it('retains all successfully read public IDs in exact fallback URL if writing fails',()=>{
        save([a,b]);vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw new Error('blocked');});
        render(<CompareProgrammeButton id={c} {...labels}/>);
        fireEvent.click(screen.getByRole('button',{name:/Compare programme/}));
        expect(screen.getByRole('alert')).toHaveTextContent('could not be saved');
        expect(screen.getByRole('link',{name:'Open this exact comparison without saving'})).toHaveAttribute('href',programmeComparisonHref([a,b,c]));
        expect(tray()).toBe([a,b].join(','));
    });
    it('full and invalid inputs produce clear bounded feedback; the full-link uses the exact captured snapshot',()=>{
        save([a,b,c,d]);const {rerender}=render(<CompareProgrammeButton id={e} {...labels}/>);
        fireEvent.click(screen.getByRole('button',{name:/Compare programme/}));
        expect(screen.getByRole('status')).toHaveTextContent('Four programmes selected');
        save([b]);
        expect(screen.getByRole('link',{name:'Open comparison'})).toHaveAttribute('href',programmeComparisonHref([a,b,c,d]));
        rerender(<CompareProgrammeButton id="invalid-private-value" {...labels}/>);
        fireEvent.click(screen.getByRole('button',{name:/Compare programme/}));
        expect(screen.getByRole('alert')).toHaveTextContent('unavailable');
        expect(screen.queryByRole('link',{name:'Open comparison'})).not.toBeInTheDocument();
        expect(tray()).toBe(b);
    });
});
