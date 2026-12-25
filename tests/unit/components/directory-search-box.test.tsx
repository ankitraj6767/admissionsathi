// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { SearchBox } from '@/components/search/search-box';

const router = vi.hoisted(() => ({ push: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => router }));
vi.mock('@/lib/analytics/client', () => ({
    firstPartyAnalyticsEnabled: () => true,
    getAnonymousId: () => '',
    track: vi.fn(),
}));

beforeEach(() => {
    router.push.mockReset();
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
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({
        ok: true, json: async () => ({ groups: [{ type: 'course', label: 'Courses', hits: [{ type: 'course', id: '1', label: 'Law', url: '/courses/law' }] }], total: 1 }),
    }));
    render(<SearchBox />);
    const input = screen.getByRole('combobox');
    fireEvent.change(input, { target: { value: 'law' } });
    await screen.findByRole('option', { name: 'Law' });
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(input.getAttribute('aria-activedescendant')).toBeTruthy();
    fireEvent.change(input, { target: { value: 'medicine' } });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(router.push).toHaveBeenCalledExactlyOnceWith('/search?q=medicine');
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
