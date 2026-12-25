// @vitest-environment jsdom
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CollegeDecisionWorksheet } from '@/components/college-decision/college-decision-worksheet';
import { createDecisionCandidate, DECISION_STORAGE_KEY, emptyDecisionWorksheet, encodeDecisionWorksheet, decodeDecisionWorksheet } from '@/lib/college-decision';
const mocks = vi.hoisted(() => ({ fetch: vi.fn(), download: vi.fn() }));
vi.mock('@/hooks/use-comparison', () => ({ useComparison: () => ({ slugs: ['public-a', 'public-b'], ready: true }) }));
vi.mock('@/lib/college-decision-export', () => ({ downloadDecisionCsv: mocks.download }));
beforeEach(() => { localStorage.clear(); vi.clearAllMocks(); vi.stubGlobal('fetch', mocks.fetch); });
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
        fireEvent.click(screen.getByRole('button', { name: 'Download private worksheet (.csv)' }));
        expect(mocks.download).toHaveBeenCalledOnce();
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

});
