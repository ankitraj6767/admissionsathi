// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ action: vi.fn(), track: vi.fn(), ready:true, storageAvailable:true, slugs:[] as string[], add:vi.fn(), remove:vi.fn() }));
vi.mock('@/actions/saved.actions', () => ({ toggleSavedItemAction: mock.action }));
vi.mock('@/hooks/use-comparison', () => ({ useComparison: () => ({ ready:mock.ready, storageAvailable:mock.storageAvailable, has:(slug:string)=>mock.slugs.includes(slug), add:mock.add, remove:mock.remove, slugs:mock.slugs }) }));
vi.mock('@/lib/analytics/client', () => ({ track: mock.track }));
import { CollegeCardActions } from '@/components/colleges/college-card-actions';

beforeEach(()=>{mock.action.mockReset();mock.track.mockReset();mock.add.mockReset().mockReturnValue({ok:true});mock.remove.mockReset();mock.ready=true;mock.storageAvailable=true;mock.slugs=[];});
describe('college card saved desired state', () => {
    it('initial Save ensures existing item, second explicit Remove removes it; no false new-save analytics', async () => {
        mock.action.mockResolvedValueOnce({ ok: true, data: { saved: true, changed: false } }).mockResolvedValueOnce({ ok: true, data: { saved: false, changed: true } });
        render(<CollegeCardActions id="first" slug="college-first" name="First" />);
        fireEvent.click(screen.getByRole('button', { name: 'Save First to your account' }));
        const removed = await screen.findByRole('button', { name: 'Remove First from saved items' });
        expect(mock.action.mock.calls[0][0]).toMatchObject({ entityId: 'first', desiredSaved: true });
        expect(mock.track).not.toHaveBeenCalled();
        await waitFor(() => expect(removed).toBeEnabled());
        fireEvent.click(removed);
        await screen.findByRole('button', { name: 'Save First to your account' });
        expect(mock.action.mock.calls[1][0]).toMatchObject({ entityId: 'first', desiredSaved: false });
    });
    it('does not transfer one college saved state to a different entity when component is reused', async () => {
        mock.action.mockReset().mockResolvedValue({ ok: true, data: { saved: true, changed: true } });
        const { rerender } = render(<CollegeCardActions id="first" slug="college-first" name="First" />);
        fireEvent.click(screen.getByRole('button', { name: 'Save First to your account' }));
        await screen.findByRole('button', { name: 'Remove First from saved items' });
        rerender(<CollegeCardActions id="second" slug="college-second" name="Second" />);
        fireEvent.click(screen.getByRole('button', { name: 'Save Second to your account' }));
        expect(mock.action.mock.calls[1][0]).toMatchObject({ entityId: 'second', desiredSaved: true });
        expect(JSON.stringify(mock.track.mock.calls)).not.toContain('college-first');
    });

    it('does not call unknown saved state false, reports existing saves honestly, and handles sign-in',async()=>{
        mock.action.mockResolvedValueOnce({ok:true,data:{saved:true,changed:false}}).mockResolvedValueOnce({ok:false,code:'UNAUTHENTICATED',error:'Please sign in.'});
        render(<CollegeCardActions id="first" slug="college-first" name="First"/>);
        const save=screen.getByRole('button',{name:'Save First to your account'});
        expect(save).not.toHaveAttribute('aria-pressed');
        fireEvent.click(save);
        const remove=await screen.findByRole('button',{name:'Remove First from saved items'});
        expect(remove).toHaveAttribute('aria-pressed','true');
        expect(screen.getByText('Already in your saved items.')).toBeInTheDocument();
        expect(screen.getByRole('link',{name:/View saved items/})).toHaveAttribute('href','/dashboard/saved');
        // The desired-state update can commit before the React transition ends.
        // Wait until the user can actually activate the remove control.
        await waitFor(()=>expect(remove).toBeEnabled());
        fireEvent.click(remove);
        expect(mock.action.mock.calls[1][0]).toMatchObject({entityId:'first',desiredSaved:false});
        await screen.findByRole('link',{name:/Sign in to save college/});
        expect(screen.getByRole('button',{name:'Save First to your account'})).not.toHaveAttribute('aria-pressed');
        expect(mock.track).not.toHaveBeenCalled();
    });
    it('does not show late saved feedback after the rendered entity changes and returns',async()=>{
        let finish!: (value:unknown)=>void;
        mock.action.mockImplementation(()=>new Promise(resolve=>{finish=resolve;}));
        const {rerender}=render(<CollegeCardActions id="first" slug="college-first" name="First"/>);
        fireEvent.click(screen.getByRole('button',{name:'Save First to your account'}));
        rerender(<CollegeCardActions id="second" slug="college-second" name="Second"/>);
        rerender(<CollegeCardActions id="first" slug="college-first" name="First"/>);
        await act(async()=>finish({ok:true,data:{saved:true,changed:true}}));
        expect(screen.queryByText('Saved to your dashboard.')).not.toBeInTheDocument();
        expect(screen.getByRole('button',{name:'Save First to your account'})).not.toHaveAttribute('aria-pressed');
    });
    it('uses explicit add/remove intent and discloses a session-only volatile comparison',()=>{
        mock.ready=false;
        const {rerender}=render(<CollegeCardActions id="first" slug="college-first" name="First"/>);
        const add=screen.getByRole('button',{name:'Add First to comparison tray'});
        expect(add).toBeDisabled();
        expect(add).not.toHaveAttribute('aria-pressed');
        mock.ready=true;mock.storageAvailable=false;
        rerender(<CollegeCardActions id="first" slug="college-first" name="First"/>);
        fireEvent.click(add);
        expect(mock.add).toHaveBeenCalledWith('college-first');
        expect(screen.getByText(/changes remain in this session only/)).toBeInTheDocument();
        mock.slugs=['college-first','second-college'];
        rerender(<CollegeCardActions id="first" slug="college-first" name="First"/>);
        expect(screen.getByRole('link',{name:'Review comparison selection from First'})).toHaveAttribute('href','/compare-colleges?colleges=college-first,second-college');
        fireEvent.click(screen.getByRole('button',{name:'Remove First from comparison tray'}));
        expect(mock.remove).toHaveBeenCalledWith('college-first');
    });
});
