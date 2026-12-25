// @vitest-environment jsdom
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CompareCollegesWidget } from '@/components/homepage/compare-colleges-widget';
import { COMPARE_STORAGE_KEY } from '@/hooks/use-comparison';
import type { MiniCollege } from '@/services/mini-college.service';

vi.mock('@/lib/analytics/client', () => ({ track: vi.fn() }));

const mini = (slug: string, name: string, extra: Partial<MiniCollege> = {}): MiniCollege => ({
    id: slug, slug, name, location: 'Fixture city', ownership: 'Public', rating: 0, ratingCount: 0, ...extra,
});
const alpha = mini('alpha', 'Alpha College', { annualFee: 0 });
const beta = mini('beta', 'Beta College', { rating: 4.2, ratingCount: 5, annualFee: 90000 });
const gamma = mini('gamma', 'Gamma College');
const delta = mini('delta', 'Delta College');

const response = (body: unknown, ok = true) => ({ ok, json: async () => body });
const hit = (slug: string, label: string, url = `/colleges/${slug}`) => ({ id: slug, label, url, sublabel: 'Fixture city' });
const suggestions = (term: string, hits: unknown[]) => response({ term, groups: [{ type: 'college', hits }] });
function deferred<T>() {
    let resolve!: (value: T) => void;
    let reject!: (error: unknown) => void;
    const promise = new Promise<T>((yes, no) => { resolve = yes; reject = no; });
    return { promise, resolve, reject };
}
const stored = () => JSON.parse(window.localStorage.getItem(COMPARE_STORAGE_KEY) ?? '[]') as string[];
const tray = () => screen.getByRole('list', { name: 'Selected colleges' });
const starterBox = () => screen.getByRole('region', { name: 'Suggested starters' });

function widget(props: Partial<React.ComponentProps<typeof CompareCollegesWidget>> = {}) {
    return render(<CompareCollegesWidget heading="Compare colleges" description="Compare your shortlist" ctaLabel="View Comparison" ctaUrl="/compare-colleges" maxColleges={4} defaultSlugs={['alpha', 'beta', 'gamma']} defaultColleges={[alpha, beta, gamma]} {...props} />);
}

beforeEach(() => {
    window.localStorage.clear();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ colleges: [], groups: [] })));
});
afterEach(() => vi.unstubAllGlobals());

describe('homepage comparison widget selection semantics', () => {
    it('keeps suggestions separate from an empty real tray and clearing the final selection really empties storage', () => {
        widget();
        expect(screen.getByText(/0 selected/)).toBeInTheDocument();
        expect(screen.queryByRole('list', { name: 'Selected colleges' })).not.toBeInTheDocument();
        expect(within(starterBox()).getByText('Suggestions only — not selected.')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Compare Now' })).toBeDisabled();
        expect(window.localStorage.getItem(COMPARE_STORAGE_KEY)).toBeNull();
        expect(fetch).not.toHaveBeenCalled();

        fireEvent.click(within(starterBox()).getByRole('button', { name: 'Add Alpha College to comparison' }));
        expect(stored()).toEqual(['alpha']);
        expect(within(tray()).getByRole('link', { name: 'Alpha College' })).toHaveAttribute('href', '/colleges/alpha');
        expect(within(tray()).getByText('No rating recorded')).toBeInTheDocument();
        expect(within(tray()).getByText('₹ 0')).toBeInTheDocument();
        expect(within(tray()).queryByLabelText(/Rated 0 out of 5/)).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Compare Now' })).toBeDisabled();

        fireEvent.click(within(starterBox()).getByRole('button', { name: 'Add Beta College to comparison' }));
        expect(stored()).toEqual(['alpha', 'beta']);
        expect(screen.getByRole('link', { name: 'Compare Now' })).toHaveAttribute('href', '/compare-colleges?colleges=alpha,beta');
        expect(within(tray()).getByLabelText('Rated 4.2 out of 5, 5 reviews')).toBeInTheDocument();
        expect(fetch).not.toHaveBeenCalled();

        fireEvent.click(within(tray()).getByRole('button', { name: 'Remove Alpha College from comparison' }));
        fireEvent.click(within(tray()).getByRole('button', { name: 'Remove Beta College from comparison' }));
        expect(stored()).toEqual([]);
        expect(screen.queryByRole('list', { name: 'Selected colleges' })).not.toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Compare Now' })).toBeDisabled();
        expect(within(starterBox()).getByRole('button', { name: 'Add Alpha College to comparison' })).toBeInTheDocument();
        expect(fetch).not.toHaveBeenCalled();
    });

    it('uses actual featured defaults as opt-in suggestions even when configured starter slugs are empty', () => {
        widget({ defaultSlugs: [], defaultColleges: [alpha, beta], maxColleges: 2 });
        expect(screen.getByText(/0 selected/)).toBeInTheDocument();
        expect(within(starterBox()).getByRole('link', { name: 'Alpha College' })).toBeInTheDocument();
        fireEvent.click(within(starterBox()).getByRole('button', { name: 'Add 2 suggestions' }));
        expect(stored()).toEqual(['alpha', 'beta']);
        expect(screen.getByRole('link', { name: 'Compare Now' })).toHaveAttribute('href', '/compare-colleges?colleges=alpha,beta');
        fireEvent.click(screen.getByRole('button', { name: 'Clear comparison tray' }));
        expect(stored()).toEqual([]);
        expect(screen.queryByRole('list', { name: 'Selected colleges' })).not.toBeInTheDocument();
    });

    it('honours the CMS suggestion limit and avoids truncating a larger existing shared tray', () => {
        window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(['alpha', 'beta', 'gamma', 'delta']));
        widget({ maxColleges: 2, suggestionLimit: 1, defaultSlugs: ['alpha', 'beta', 'gamma', 'delta'], defaultColleges: [alpha, beta, gamma, delta] });
        expect(screen.getByText(/4 selected/)).toBeInTheDocument();
        expect(screen.getByText(/All existing choices are kept/)).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Search colleges to add' })).not.toBeInTheDocument();
        fireEvent.click(within(tray()).getByRole('button', { name: 'Remove Alpha College from comparison' }));
        expect(stored()).toEqual(['beta', 'gamma', 'delta']);
        expect(screen.getByRole('link', { name: 'Compare Now' })).toHaveAttribute('href', '/compare-colleges?colleges=beta,gamma,delta');
        fireEvent.click(screen.getByRole('button', { name: 'Clear comparison tray' }));
        expect(within(starterBox()).getAllByRole('button', { name: /Add .* to comparison/ })).toHaveLength(1);
    });

    it('hides suggestions when configured off and sanitizes any landing URL without pre-selecting colleges', () => {
        const { rerender } = widget({ suggestionLimit: 0, ctaUrl: '/compare-colleges?colleges=alpha,beta&share=fixture' });
        expect(screen.queryByRole('region', { name: 'Suggested starters' })).not.toBeInTheDocument();
        expect(screen.getByRole('link', { name: 'Open compare page' })).toHaveAttribute('href', '/compare-colleges');
        expect(screen.getByRole('button', { name: 'Search colleges to add' })).toBeInTheDocument();
        rerender(<CompareCollegesWidget heading="Compare colleges" maxColleges={4} defaultSlugs={[]} defaultColleges={[]} ctaUrl="javascript:alert(1)" />);
        expect(screen.getByRole('link', { name: 'Open compare page' })).toHaveAttribute('href', '/compare-colleges');
    });

    it('applies the configured add cap against current storage even before a cross-component change reaches this render', () => {
        widget({ maxColleges: 2, defaultSlugs: ['alpha', 'beta'], defaultColleges: [alpha, beta] });
        // Simulate the current shared store changing just before its notification.
        window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(['beta', 'gamma']));
        fireEvent.click(within(starterBox()).getByRole('button', { name: 'Add Alpha College to comparison' }));
        expect(stored()).toEqual(['beta', 'gamma']);
        expect(screen.getByRole('alert')).toHaveTextContent('You can add up to 2 colleges here.');
    });

    it('does not exceed a configured add limit even with search results outside the suggested starters', async () => {
        widget({ maxColleges: 2, suggestionLimit: 2 });
        fireEvent.click(within(starterBox()).getByRole('button', { name: 'Add Alpha College to comparison' }));
        fireEvent.click(within(starterBox()).getByRole('button', { name: 'Add Beta College to comparison' }));
        expect(stored()).toEqual(['alpha', 'beta']);
        expect(screen.queryByRole('button', { name: 'Search colleges to add' })).not.toBeInTheDocument();
        expect(screen.queryByRole('region', { name: 'Suggested starters' })).not.toBeInTheDocument();
    });
});

describe('comparison autocomplete and mini lookup races', () => {
    it('aborts an old query immediately on typing and cannot show its late response or stale empty state', async () => {
        const first = deferred<ReturnType<typeof response>>();
        const second = deferred<ReturnType<typeof response>>();
        let firstSignal: AbortSignal | undefined;
        const request = vi.fn((url: string, options: { signal: AbortSignal }) => {
            const query = new URL(url, 'https://fixture.invalid').searchParams.get('q');
            if (query === 'al') { firstSignal = options.signal; return first.promise; }
            if (query === 'be') return second.promise;
            return Promise.resolve(response({ colleges: [] }));
        });
        vi.stubGlobal('fetch', request);
        widget({ suggestionLimit: 0 });
        fireEvent.click(screen.getByRole('button', { name: 'Search colleges to add' }));
        const input = screen.getByRole('searchbox', { name: 'Search colleges to compare' });
        fireEvent.change(input, { target: { value: 'al' } });
        await waitFor(() => expect(request).toHaveBeenCalledTimes(1), { timeout: 2500 });
        fireEvent.change(input, { target: { value: 'be' } });
        expect(firstSignal?.aborted).toBe(true);
        await act(async () => { first.resolve(suggestions('al', [hit('alpha', 'Alpha College')])); });
        expect(screen.queryByRole('button', { name: 'Add Alpha College to comparison' })).not.toBeInTheDocument();
        expect(screen.getByText('Searching colleges…')).toBeInTheDocument();
        expect(screen.queryByText('No colleges match this search.')).not.toBeInTheDocument();
        await waitFor(() => expect(request).toHaveBeenCalledTimes(2), { timeout: 2500 });
        await act(async () => { second.resolve(suggestions('be', [hit('beta', 'Beta College')])); });
        expect(await screen.findByRole('button', { name: 'Add Beta College to comparison' })).toBeInTheDocument();
        expect(screen.queryByRole('button', { name: 'Add Alpha College to comparison' })).not.toBeInTheDocument();
    });

    it('does not report aborted search as a failure, but distinguishes real request failure from a legitimate zero after retry', async () => {
        const old = deferred<ReturnType<typeof response>>();
        const request = vi.fn().mockReturnValueOnce(old.promise).mockResolvedValueOnce(response({ unavailable: true }, false)).mockResolvedValueOnce(suggestions('fresh', []));
        vi.stubGlobal('fetch', request);
        widget({ suggestionLimit: 0 });
        fireEvent.click(screen.getByRole('button', { name: 'Search colleges to add' }));
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'old' } });
        await waitFor(() => expect(request).toHaveBeenCalledTimes(1), { timeout: 2500 });
        fireEvent.click(screen.getByRole('button', { name: 'Close search' }));
        await act(async () => { old.reject(new DOMException('Cancelled', 'AbortError')); });
        expect(screen.queryByText(/College search is temporarily unavailable/)).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Search colleges to add' }));
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'fresh' } });
        expect(await screen.findByText(/College search is temporarily unavailable/)).toBeInTheDocument();
        expect(screen.queryByText('No colleges match this search.')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Retry search' }));
        expect(await screen.findByText('No colleges match this search.')).toBeInTheDocument();
        expect(screen.queryByText(/College search is temporarily unavailable/)).not.toBeInTheDocument();
    });

    it('allows only canonical college hit paths and never picks unsafe URLs', async () => {
        vi.stubGlobal('fetch', vi.fn((url: string) => {
            if (url.startsWith('/api/colleges/mini')) return Promise.resolve(response({ colleges: [mini('safe-college', 'Safe College')] }));
            return Promise.resolve(response({ term: 'safe', groups: [
                { type: 'college', hits: [
                    hit('evil', 'External hit', 'https://evil.example/colleges/evil'),
                    hit('query', 'Query hit', '/colleges/query?next=evil'),
                    hit('route', 'Traversal hit', '/colleges/route/../admin'),
                    hit('safe-college', 'Safe College', '/colleges/safe-college/'),
                ] },
                { type: 'course', hits: [hit('noncollege', 'Wrong group')] },
            ] }));
        }));
        widget({ suggestionLimit: 0 });
        fireEvent.click(screen.getByRole('button', { name: 'Search colleges to add' }));
        fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'safe' } });
        const add = await screen.findByRole('button', { name: 'Add Safe College to comparison' });
        expect(screen.getAllByRole('button', { name: /Add .* to comparison/ })).toHaveLength(1);
        fireEvent.click(add);
        expect(stored()).toEqual(['safe-college']);
        expect(await within(tray()).findByRole('link', { name: 'Safe College' })).toHaveAttribute('href', '/colleges/safe-college');
    });

    it('keeps actual selected slugs through mini lookup races, retry failure and true missing records', async () => {
        window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(['remote-one']));
        const first = deferred<ReturnType<typeof response>>();
        const second = deferred<ReturnType<typeof response>>();
        let priorSignal: AbortSignal | undefined;
        let remoteTwoRequests = 0;
        const request = vi.fn((url: string, options: { signal: AbortSignal }) => {
            const query = new URL(url, 'https://fixture.invalid').searchParams.get('slugs');
            if (query === 'remote-one') { priorSignal = options.signal; return first.promise; }
            if (query === 'remote-two' && ++remoteTwoRequests === 1) return second.promise;
            return Promise.resolve(response({ colleges: [] }));
        });
        vi.stubGlobal('fetch', request);
        widget({ suggestionLimit: 0 });
        await waitFor(() => expect(request).toHaveBeenCalledTimes(1));
        expect(within(tray()).getByText('remote one')).toBeInTheDocument();
        act(() => {
            window.localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(['remote-two']));
            window.dispatchEvent(new StorageEvent('storage', { key: COMPARE_STORAGE_KEY }));
        });
        expect(priorSignal?.aborted).toBe(true);
        await act(async () => { first.resolve(response({ colleges: [mini('remote-one', 'Stale remote college')] })); });
        expect(screen.queryByText('Stale remote college')).not.toBeInTheDocument();
        await act(async () => { second.resolve(response({ unavailable: true }, false)); });
        expect(await screen.findByText(/College details are temporarily unavailable/)).toBeInTheDocument();
        expect(stored()).toEqual(['remote-two']);
        expect(within(tray()).getByText('remote two')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Retry college details' }));
        expect(await screen.findByText(/College details not returned by the current catalogue/)).toBeInTheDocument();
        expect(screen.queryByText(/College details are temporarily unavailable/)).not.toBeInTheDocument();
        fireEvent.click(within(tray()).getByRole('button', { name: 'Remove remote two from comparison' }));
        expect(stored()).toEqual([]);
        expect(screen.getByText(/0 selected/)).toBeInTheDocument();
        expect(request).toHaveBeenCalledTimes(3);
    });
});
