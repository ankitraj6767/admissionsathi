// @vitest-environment jsdom
// @vitest-environment-options {"url":"https://admissionsathi.example.com/compare-colleges?share=PRIVATE_TOKEN"}
import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ComparisonToolbar } from '@/components/colleges/comparison-toolbar';

const mocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), save: vi.fn(), storageAvailable: true }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/hooks/use-comparison', () => ({
    useComparison: () => ({ slugs: ['saved-college'], ready: true, storageAvailable: mocks.storageAvailable, replace: mocks.replace, max: 4 }),
}));
vi.mock('@/actions/comparison.actions', () => ({ saveComparisonAction: mocks.save }));

beforeEach(() => { mocks.storageAvailable = true; mocks.replace.mockReset().mockReturnValue({ persisted: true }); });

describe('ComparisonToolbar URL selection', () => {
    it('does not merge a saved tray with a shared URL and removes exactly the displayed college', () => {
        render(<ComparisonToolbar initialSlugs={['first', 'second']} names={{ first: 'First College', second: 'Second College' }} canRestore={false} />);
        expect(screen.getByText('2/4 selected')).toBeInTheDocument();
        expect(screen.getByRole('region',{name:'Choose colleges to compare'})).toHaveAttribute('tabindex','-1');
        expect(screen.getByRole('link',{name:'Jump to metrics'})).toHaveAttribute('href','#comparison-metrics');
        expect(screen.queryByText('saved college')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Remove First College from comparison' }));
        expect(mocks.replace).toHaveBeenCalledWith(['second']);
        expect(mocks.push).toHaveBeenCalledWith('/compare-colleges?colleges=second', { scroll: false });
    });

    it('reorders the visible public selection explicitly and keeps tray order synchronized',()=>{
        const {rerender}=render(<ComparisonToolbar initialSlugs={['first','second']} names={{first:'First College',second:'Second College'}} canRestore={false}/>);
        expect(screen.getByRole('button',{name:'Move First College earlier'})).toBeDisabled();
        fireEvent.click(screen.getByRole('button',{name:'Move Second College earlier'}));
        expect(mocks.replace).toHaveBeenCalledWith(['second','first']);
        expect(mocks.push).toHaveBeenCalledWith('/compare-colleges?colleges=second,first',{scroll:false});
        rerender(<ComparisonToolbar initialSlugs={['second','first']} names={{first:'First College',second:'Second College'}} canRestore={false}/>);
        expect(screen.getByRole('button',{name:'Move Second College later'})).toHaveFocus();
    });

    it('allows resuming the stored tray explicitly from the empty base route', () => {
        render(<ComparisonToolbar initialSlugs={[]} />);
        expect(screen.getByText('0/4 selected')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Resume comparison' }));
        expect(mocks.push).toHaveBeenCalledWith('/compare-colleges?colleges=saved-college', { scroll: false });
    });

    it('keeps returned real hits on partial search, excludes promoted entries and ignores stale native input',async()=>{
        vi.useFakeTimers();mocks.push.mockClear();
        try{
            vi.stubGlobal('fetch',vi.fn().mockResolvedValue({ok:true,json:async()=>({unavailable:true,groups:[{type:'college',hits:[
                {id:'actual',type:'college',label:'Actual college',url:'/colleges/actual'},
                {id:'promoted',type:'college',label:'Promoted page',url:'/colleges/promoted',promoted:true},
            ]}]})}));
            render(<ComparisonToolbar initialSlugs={[]} canRestore={false}/>);
            const input=screen.getByLabelText('Find a college') as HTMLInputElement;
            fireEvent.change(input,{target:{value:'actual'}});
            await act(async()=>{await vi.advanceTimersByTimeAsync(261);});
            expect(screen.getByText(/Some suggestions are unavailable/)).toBeInTheDocument();
            expect(screen.queryByRole('button',{name:'Promoted page'})).not.toBeInTheDocument();
            const actual=screen.getByRole('button',{name:'Actual college'});
            input.value='different';
            fireEvent.click(actual);
            expect(mocks.push).not.toHaveBeenCalled();
            fireEvent.change(input,{target:{value:'another college'}});
            expect(screen.queryByRole('button',{name:'Actual college'})).not.toBeInTheDocument();
        } finally {vi.unstubAllGlobals();vi.useRealTimers();}
    });

    it('creates a public link for a shortlist containing just one college', async () => {
        render(<ComparisonToolbar initialSlugs={['first']} canRestore={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Share' }));
        const share = await screen.findByLabelText('Comparison share URL');
        expect((share as HTMLInputElement).value).toContain('/compare-colleges?colleges=first');
    });

    it('shares the visible URL selection rather than the local tray', async () => {

        render(<ComparisonToolbar initialSlugs={['first', 'second']} canRestore={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Share' }));
        const share = await screen.findByLabelText('Comparison share URL');
        expect((share as HTMLInputElement).value).toContain('/compare-colleges?colleges=first,second');
        expect((share as HTMLInputElement).value).not.toContain('saved-college');
        expect(mocks.save).not.toHaveBeenCalled();
        expect(mocks.push).not.toHaveBeenCalledWith(expect.stringContaining('share='));
    });

    it('reports actual write result on the first failed save, not stale available storage state', () => {
        mocks.replace.mockReturnValue({ persisted: false });
        const { rerender } = render(<ComparisonToolbar initialSlugs={['first']} canRestore={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Save selection to tray' }));
        expect(screen.getByText(/Comparison kept for this session only/)).toBeInTheDocument();
        expect(screen.queryByText('Comparison saved to your browser tray.')).not.toBeInTheDocument();
        mocks.storageAvailable = false;
        rerender(<ComparisonToolbar initialSlugs={['first']} canRestore={false} />);
        expect(screen.getByText(/Browser storage is unavailable or unreadable/)).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Keep selection for this session' })).toBeInTheDocument();
    });

    it('confirms persistence only on successful write and does not call a volatile tray saved', () => {
        const { rerender } = render(<ComparisonToolbar initialSlugs={['first']} canRestore={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Save selection to tray' }));
        expect(screen.getByText('Comparison saved to your browser tray.')).toBeInTheDocument();
        mocks.storageAvailable = false;
        rerender(<ComparisonToolbar initialSlugs={[]} />);
        expect(screen.getByText(/session comparison tray/)).toBeInTheDocument();
        expect(screen.queryByText(/saved comparison tray/)).not.toBeInTheDocument();
    });

    it('clears old share and save feedback across back navigation and ignores late clipboard completion', async () => {
        let resolve!: () => void;
        const clipboard = {writeText: vi.fn().mockImplementation(() => new Promise<void>(done => { resolve = done; }))};
        const existing = Object.getOwnPropertyDescriptor(navigator, 'clipboard');
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: clipboard });
        try {
            const { rerender } = render(<ComparisonToolbar initialSlugs={['first']} canRestore={false} />);
            fireEvent.click(screen.getByRole('button', { name: 'Share' }));
            expect(screen.getByLabelText('Comparison share URL')).toHaveValue('https://admissionsathi.example.com/compare-colleges?colleges=first');
            expect(clipboard.writeText).toHaveBeenCalledWith('https://admissionsathi.example.com/compare-colleges?colleges=first');
            rerender(<ComparisonToolbar initialSlugs={['second']} canRestore={false} />);
            rerender(<ComparisonToolbar initialSlugs={['first']} canRestore={false} />);
            await act(async () => { resolve(); });
            expect(screen.queryByLabelText('Comparison share URL')).not.toBeInTheDocument();
            expect(screen.queryByText(/Share link copied/)).not.toBeInTheDocument();
            fireEvent.click(screen.getByRole('button', { name: 'Save selection to tray' }));
            expect(screen.getByText('Comparison saved to your browser tray.')).toBeInTheDocument();
            rerender(<ComparisonToolbar initialSlugs={['second']} canRestore={false} />);
            rerender(<ComparisonToolbar initialSlugs={['first']} canRestore={false} />);
            expect(screen.queryByText('Comparison saved to your browser tray.')).not.toBeInTheDocument();
        } finally {
            if(existing)Object.defineProperty(navigator, 'clipboard', existing);
            else Reflect.deleteProperty(navigator, 'clipboard');
        }
    });
});
