// @vitest-environment jsdom
import { act, render, screen, fireEvent, waitFor, cleanup, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollegeDecisionWorksheet } from '@/components/college-decision/college-decision-worksheet';
import { createDecisionCandidate, DECISION_STORAGE_KEY, emptyDecisionWorksheet, encodeDecisionWorksheet, decodeDecisionWorksheet } from '@/lib/college-decision';
const mocks = vi.hoisted(() => ({ fetch: vi.fn(), download: vi.fn() }));
vi.mock('@/hooks/use-comparison', () => ({ useComparison: () => ({ slugs: ['public-a', 'public-b'], ready: true }) }));
vi.mock('@/lib/college-decision-export', () => ({ downloadDecisionCsv: mocks.download }));
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); mocks.download.mockReset(); vi.stubGlobal('fetch', mocks.fetch); });
afterEach(() => { cleanup(); vi.unstubAllGlobals(); });
describe('private choice worksheet', () => {
    it('persists personal ratings, withholds incomplete scores, and confirms removals', async () => {
        const { unmount } = render(<CollegeDecisionWorksheet />);
        fireEvent.change(await screen.findByLabelText('Programme fit priority'), { target: { value: '3' } });
        fireEvent.change(screen.getByLabelText('Affordability priority'), { target: { value: '1' } });
        fireEvent.change(screen.getByLabelText('College name'), { target: { value: 'My college' } });
        fireEvent.click(screen.getByRole('button', { name: 'Add college' }));
        expect(screen.getByText('Not scored')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('My college Programme fit rating'), { target: { value: '5' } });
        expect(screen.getByText('Not scored')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('My college Affordability rating'), { target: { value: '1' } });
        expect(screen.getByText('4.0 / 5')).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('My college Programme fit notes'), { target: { value: 'Check curriculum' } });
        unmount();
        render(<CollegeDecisionWorksheet />);
        expect(await screen.findByText('4.0 / 5')).toBeInTheDocument();
        expect(screen.getByLabelText('My college Programme fit notes')).toHaveValue('Check curriculum');
        fireEvent.click(screen.getByRole('button', { name: 'Download private worksheet without notes (.csv)' }));
        expect(mocks.download).toHaveBeenCalledOnce();
        expect(mocks.download).toHaveBeenCalledWith(expect.objectContaining({candidates:expect.any(Array)}),{includeNotes:false});
        expect(screen.getByText(/Prepared a private CSV.*without evidence notes/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Remove My college' }));
        expect(screen.getByText('Remove this college and its notes?')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Confirm removal' }));
        expect(screen.queryByRole('heading', { name: 'My college' })).not.toBeInTheDocument();
        expect(mocks.fetch).not.toHaveBeenCalled();
    });
    it('only requests public IDs on review and requires explicit add', async () => {
        mocks.fetch.mockResolvedValue({ ok: true, json: async () => ({ colleges: [{ slug: 'public-a', name: 'Public A', location: '', programmes: [] }], missingCount: 1 }) });
        render(<CollegeDecisionWorksheet />);
        fireEvent.change(await screen.findByLabelText('College name'), { target: { value: 'Private manual draft' } });
        expect(mocks.fetch).not.toHaveBeenCalled();
        fireEvent.click(screen.getByRole('button', { name: 'Review comparison colleges (2)' }));
        const add = await screen.findByRole('button', { name: 'Add Public A' });
        expect(mocks.fetch).toHaveBeenCalledWith('/api/admission-planner/catalogue?slugs=public-a&slugs=public-b', expect.objectContaining({ credentials: 'omit', cache: 'no-store' }));
        expect(screen.queryByRole('heading', { name: 'Public A' })).not.toBeInTheDocument();
        fireEvent.click(add);
        expect(screen.getByRole('heading', { name: 'Public A' })).toBeInTheDocument();
        expect(screen.getByLabelText('College name')).toHaveValue('Private manual draft');
        expect(add).toBeDisabled();
    });
    it('does not overwrite malformed stored data', async () => {
        localStorage.setItem(DECISION_STORAGE_KEY, '{"version":99}');
        render(<CollegeDecisionWorksheet />);
        fireEvent.change(await screen.findByLabelText('Programme fit priority'), { target: { value: '3' } });
        await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Local storage is unavailable'));
        expect(localStorage.getItem(DECISION_STORAGE_KEY)).toBe('{"version":99}');
    });
    it('does not overwrite a concurrent tab’s independent ratings, notes or weights', async () => {
        const candidate = createDecisionCandidate('Shared college', 'shared');
        const initial = { ...emptyDecisionWorksheet(), candidates: [candidate] };
        localStorage.setItem(DECISION_STORAGE_KEY, encodeDecisionWorksheet(initial));
        render(<CollegeDecisionWorksheet />);
        await screen.findByRole('heading', { name: 'Shared college' });
        localStorage.setItem(DECISION_STORAGE_KEY, encodeDecisionWorksheet({ ...initial, weights: { ...initial.weights, career: 3 }, candidates: [{ ...candidate, notes: { ...candidate.notes, career: 'Other tab' }, ratings: { ...candidate.ratings, career: 5 } }] }));
        fireEvent.change(screen.getByLabelText('Shared college Programme fit rating'), { target: { value: '4' } });
        expect(decodeDecisionWorksheet(localStorage.getItem(DECISION_STORAGE_KEY))).toMatchObject({ weights: { career: 3 }, candidates: [{ ratings: { career: 5, programme: 4 }, notes: { career: 'Other tab' } }] });
    });
    it('does not resurrect a concurrent removal from a stale rendered field', async () => {
        const candidate = createDecisionCandidate('Gone college', 'gone');
        localStorage.setItem(DECISION_STORAGE_KEY, encodeDecisionWorksheet({ ...emptyDecisionWorksheet(), candidates: [candidate] }));
        render(<CollegeDecisionWorksheet />);
        const rating = await screen.findByLabelText('Gone college Programme fit rating');
        localStorage.setItem(DECISION_STORAGE_KEY, encodeDecisionWorksheet(emptyDecisionWorksheet()));
        fireEvent.change(rating, { target: { value: '5' } });
        expect(screen.getByRole('alert')).toHaveTextContent('no longer in the worksheet');
        expect(screen.queryByRole('heading', { name: 'Gone college' })).not.toBeInTheDocument();
        expect(decodeDecisionWorksheet(localStorage.getItem(DECISION_STORAGE_KEY))?.candidates).toEqual([]);
    });
    it('requires a fresh confirmation before removing concurrently edited work, then restores focus', async () => {
        const candidate = createDecisionCandidate('Edited college', 'edited');
        const initial = { ...emptyDecisionWorksheet(), candidates: [candidate] };
        localStorage.setItem(DECISION_STORAGE_KEY, encodeDecisionWorksheet(initial));
        render(<CollegeDecisionWorksheet />);
        fireEvent.click(await screen.findByRole('button', { name: 'Remove Edited college' }));
        localStorage.setItem(DECISION_STORAGE_KEY, encodeDecisionWorksheet({ ...initial, candidates: [{ ...candidate, notes: { ...candidate.notes, career: 'New notes' } }] }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm removal' }));
        expect(screen.getByRole('alert')).toHaveTextContent('changed in another tab');
        expect(screen.getByLabelText('Edited college Career preparation notes')).toHaveValue('New notes');
        fireEvent.click(screen.getByRole('button', { name: 'Remove Edited college' }));
        fireEvent.click(screen.getByRole('button', { name: 'Confirm removal' }));
        expect(screen.getByLabelText('College name')).toHaveFocus();
        expect(decodeDecisionWorksheet(localStorage.getItem(DECISION_STORAGE_KEY))?.candidates).toEqual([]);
    });

    it('defaults to notes omitted, requires explicit evidence-note review including inactive notes, and restores focus',async()=>{
        const candidate=createDecisionCandidate('Private college','private');
        candidate.notes.career='Private zero-weight research';
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet({...emptyDecisionWorksheet(),candidates:[candidate]}));
        render(<CollegeDecisionWorksheet/>);
        const primary=await screen.findByRole('button',{name:'Download private worksheet without notes (.csv)'});
        expect(screen.queryByRole('region',{name:'Private evidence notes review'})).toBeNull();
        fireEvent.click(primary);
        expect(mocks.download).toHaveBeenLastCalledWith(expect.anything(),{includeNotes:false});
        const review=screen.getByRole('button',{name:'Review export with evidence notes'});
        fireEvent.click(review);
        const panel=screen.getByRole('region',{name:'Private evidence notes review'});
        expect(within(panel).getByRole('heading',{name:'Private evidence notes review'})).toHaveFocus();
        expect(within(panel).getByText('Private zero-weight research')).toBeInTheDocument();
        expect(mocks.download).toHaveBeenCalledTimes(1);
        fireEvent.click(within(panel).getByRole('button',{name:'Download private worksheet with notes (.csv)'}));
        expect(mocks.download).toHaveBeenLastCalledWith(expect.objectContaining({candidates:[candidate]}),{includeNotes:true});
        expect(screen.getByText(/Prepared a private CSV.*with the reviewed evidence notes/)).toBeInTheDocument();
        expect(screen.getByRole('button',{name:'Review export with evidence notes'})).toHaveFocus();
        expect(screen.queryByRole('region',{name:'Private evidence notes review'})).toBeNull();
        expect(mocks.fetch).not.toHaveBeenCalled();
    });

    it('does not export an unreviewed newer tab snapshot, requires explicit updated review before even a notes-omitted download',async()=>{
        const candidate=createDecisionCandidate('My alternative','alternative');
        const state={...emptyDecisionWorksheet(),candidates:[candidate]};
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet(state));
        render(<CollegeDecisionWorksheet/>);
        const download=await screen.findByRole('button',{name:'Download private worksheet without notes (.csv)'});
        const newer={...state,candidates:[{...candidate,notes:{...candidate.notes,career:'New private note'},ratings:{...candidate.ratings,career:4 as const}}]};
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet(newer));
        fireEvent.click(download);
        expect(mocks.download).not.toHaveBeenCalled();
        expect(screen.getByText(/worksheet changed since this view/)).toHaveFocus();
        expect(download).toBeDisabled();
        fireEvent.click(screen.getByRole('button',{name:'Review updated worksheet'}));
        expect(screen.getByText(/Updated worksheet reviewed/)).toHaveFocus();
        expect(download).toBeEnabled();
        fireEvent.click(download);
        expect(mocks.download).toHaveBeenCalledExactlyOnceWith(newer,{includeNotes:false});
    });

    it('invalidates an open evidence note review when the rendered browser storage snapshot changes',async()=>{
        const candidate=createDecisionCandidate('Private college','private');
        candidate.notes.programme='Original note';
        const state={...emptyDecisionWorksheet(),candidates:[candidate]};
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet(state));
        render(<CollegeDecisionWorksheet/>);
        fireEvent.click(await screen.findByRole('button',{name:'Review export with evidence notes'}));
        const current=screen.getByRole('button',{name:'Download private worksheet with notes (.csv)'});
        expect(current).toBeEnabled();
        const newer={...state,candidates:[{...candidate,notes:{...candidate.notes,career:'Other tab note'}}]};
        act(()=>{
            const encoded=encodeDecisionWorksheet(newer);
            localStorage.setItem(DECISION_STORAGE_KEY,encoded);
            window.dispatchEvent(new StorageEvent('storage',{key:DECISION_STORAGE_KEY,newValue:encoded}));
        });
        expect(screen.queryByRole('region',{name:'Private evidence notes review'})).toBeNull();
        expect(screen.getByRole('button',{name:'Download private worksheet without notes (.csv)'})).toBeDisabled();
        expect(mocks.download).not.toHaveBeenCalled();
        expect(screen.getByText(/worksheet changed in another tab/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button',{name:'Review updated worksheet'}));
        fireEvent.click(screen.getByRole('button',{name:'Review export with evidence notes'}));
        expect(within(screen.getByRole('region',{name:'Private evidence notes review'})).getByText('Other tab note')).toBeInTheDocument();
        const reviewed=screen.getByRole('button',{name:'Download private worksheet with notes (.csv)'});
        expect(reviewed).toBeEnabled();
        fireEvent.click(reviewed);
        expect(mocks.download).toHaveBeenCalledExactlyOnceWith(newer,{includeNotes:true});
    });

    it('does not export a silently changed snapshot after explicit note review',async()=>{
        const candidate=createDecisionCandidate('Private college','private');
        candidate.notes.programme='Reviewed note';
        const state={...emptyDecisionWorksheet(),candidates:[candidate]};
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet(state));
        render(<CollegeDecisionWorksheet/>);
        fireEvent.click(await screen.findByRole('button',{name:'Review export with evidence notes'}));
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet({...state,candidates:[{...candidate,notes:{...candidate.notes,programme:'Unreviewed new note'}}]}));
        fireEvent.click(screen.getByRole('button',{name:'Download private worksheet with notes (.csv)'}));
        expect(mocks.download).not.toHaveBeenCalled();
        expect(screen.queryByRole('region',{name:'Private evidence notes review'})).toBeNull();
        expect(screen.getByRole('button',{name:'Download private worksheet without notes (.csv)'})).toBeDisabled();
    });

    it('announces a local export failure, keeps the worksheet, and never claims the file was saved',async()=>{
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet({...emptyDecisionWorksheet(),candidates:[createDecisionCandidate('A college','a')]}));
        mocks.download.mockImplementationOnce(()=>{throw new Error('blocked');});
        render(<CollegeDecisionWorksheet/>);
        const download=await screen.findByRole('button',{name:'Download private worksheet without notes (.csv)'});
        const before=localStorage.getItem(DECISION_STORAGE_KEY);
        fireEvent.click(download);
        expect(screen.getByRole('alert')).toHaveTextContent('Could not prepare the CSV');
        expect(screen.getByRole('alert')).toHaveFocus();
        expect(localStorage.getItem(DECISION_STORAGE_KEY)).toBe(before);
        expect(download).toBeEnabled();
        fireEvent.click(download);
        expect(screen.getByText(/Your browser controls the download/)).toBeInTheDocument();
        expect(screen.queryByRole('alert')).toBeNull();
    });

    it('focuses cancel and restores focus to the same or adjacent candidate controls rather than scrolling to the add form',async()=>{
        const a=createDecisionCandidate('First college','first');
        const b=createDecisionCandidate('Second college','second');
        localStorage.setItem(DECISION_STORAGE_KEY,encodeDecisionWorksheet({...emptyDecisionWorksheet(),candidates:[a,b]}));
        render(<CollegeDecisionWorksheet/>);
        const first=await screen.findByRole('button',{name:'Remove First college'});
        fireEvent.click(first);
        expect(screen.getByRole('button',{name:'Cancel',exact:true})).toHaveFocus();
        fireEvent.click(screen.getByRole('button',{name:'Cancel',exact:true}));
        expect(screen.getByRole('button',{name:'Remove First college'})).toHaveFocus();
        fireEvent.click(screen.getByRole('button',{name:'Remove First college'}));
        fireEvent.click(screen.getByRole('button',{name:'Confirm removal'}));
        expect(screen.getByRole('button',{name:'Remove Second college'})).toHaveFocus();
        expect(decodeDecisionWorksheet(localStorage.getItem(DECISION_STORAGE_KEY))?.candidates).toEqual([b]);
    });

});
