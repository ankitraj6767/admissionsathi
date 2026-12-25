// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchResultsView } from '@/components/search/search-results-view';
import { COMPARE_STORAGE_KEY } from '@/hooks/use-comparison';
import { comparisonResultSlug } from '@/lib/search-results-presentation';
import type { SearchHit, SearchResponse } from '@/services/search.service';

const mocks = vi.hoisted(() => ({ track: vi.fn() }));
vi.mock('@/lib/analytics/client', () => ({ track: mocks.track }));
vi.mock('@/components/ui/intent-link', () => ({
    IntentLink: ({ children, href, ...props }: React.AnchorHTMLAttributes<HTMLAnchorElement>) => <a href={href} {...props}>{children}</a>,
}));
const first: SearchHit = { type: 'college', id: 'fixture-one', label: 'First College', url: '/colleges/first-college' };
const second: SearchHit = { type: 'college', id: 'fixture-two', label: 'Second College', url: '/colleges/second-college' };
const results = (hits: SearchHit[]): SearchResponse => ({ term: 'college', groups: [{ type: 'college', label: 'Colleges', hits }], total: hits.length, tookMs: 5 });

beforeEach(() => { localStorage.clear(); mocks.track.mockReset(); });
describe('search result comparison shortlist', () => {
    it('adds multiple exact published search candidates to the existing browser tray without navigating or storing the search query', () => {
        localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(['already-selected']));
        render(<SearchResultsView term="private typed term" scope="college" result={results([first,second])} examples={[]} />);
        expect(screen.getByText('1/4 selected')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Add First College to comparison tray' }));
        fireEvent.click(screen.getByRole('button', { name: 'Add Second College to comparison tray' }));
        expect(screen.getByText('3/4 selected')).toBeInTheDocument();
        expect(screen.getByRole('button', { name: 'Remove First College from comparison tray' })).toHaveAttribute('aria-pressed', 'true');
        expect(screen.getByRole('link', { name: /Review comparison/ })).toHaveAttribute('href', '/compare-colleges?colleges=already-selected,first-college,second-college');
        expect(screen.getByRole('link', { name: 'Compare First College' })).toHaveAttribute('href', '/compare-colleges?colleges=first-college');
        expect(localStorage.getItem(COMPARE_STORAGE_KEY)).toBe('["already-selected","first-college","second-college"]');
        expect(JSON.stringify(mocks.track.mock.calls)).not.toContain('private typed term');
        expect(JSON.stringify(mocks.track.mock.calls)).not.toContain('first-college');
        const selected = screen.getByRole('list', { name: 'Selected comparison colleges' });
        fireEvent.click(within(selected).getByRole('button', { name: 'Remove already-selected from selected colleges' }));
        expect(screen.getByRole('link', { name: /Review comparison/ })).toHaveAttribute('href', '/compare-colleges?colleges=first-college,second-college');
        fireEvent.click(screen.getByRole('button', { name: 'Remove First College from comparison tray' }));
        expect(screen.getByRole('button', { name: 'Add First College to comparison tray' })).toHaveAttribute('aria-pressed', 'false');
    });
    it('keeps fourth-college maximum and tells the user why a fifth cannot be added', () => {
        localStorage.setItem(COMPARE_STORAGE_KEY, JSON.stringify(['a','b','c','d']));
        render(<SearchResultsView term="college" result={results([first])} examples={[]} />);
        expect(screen.getByText('Tray full. Remove a selected college before adding another.')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Add First College to comparison tray' }));
        expect(screen.getByText('You can compare up to 4 colleges.')).toBeInTheDocument();
        expect(screen.getByRole('link', { name: /Review comparison/ })).toHaveAttribute('href', '/compare-colleges?colleges=a,b,c,d');
    });
    it('never offers tray actions for editorial suggestions, unsafe destinations or location directory results', () => {
        const promotion = { ...first, promoted: true };
        expect(comparisonResultSlug(promotion)).toBeNull();
        expect(comparisonResultSlug({ ...first, url: '/colleges/city' })).toBeNull();
        expect(comparisonResultSlug({ ...first, url: '/colleges/first-college?token=private' })).toBeNull();
        render(<SearchResultsView term="college" result={results([promotion, { ...second, url: 'https://external.example/' }])} examples={[]} />);
        expect(screen.queryByRole('heading', { name: 'Build a comparison shortlist' })).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /comparison tray/ })).not.toBeInTheDocument();
    });
    it('labels unreadable storage as session-only while preserving corrupted data, not promising a persisted shortlist', () => {
        localStorage.setItem(COMPARE_STORAGE_KEY, '{corrupted');
        render(<SearchResultsView term="college" result={results([first])} examples={[]} />);
        expect(screen.getByText(/Browser storage is blocked or unreadable/)).toBeInTheDocument();
        // A corrupt value preserves any existing volatile tray (including a
        // full one previously seen by the shared hook). Make room explicitly.
        const selected = screen.queryByRole('list', { name: 'Selected comparison colleges' });
        if (screen.queryByText('4/4 selected') && selected) fireEvent.click(within(selected).getAllByRole('button')[0]!);
        fireEvent.click(screen.getByRole('button', { name: 'Add First College to comparison tray' }));
        expect(localStorage.getItem(COMPARE_STORAGE_KEY)).toBe('{corrupted');
        expect(screen.getByRole('link', { name: /Review comparison/ }).getAttribute('href')).toContain('first-college');
    });
});
