// @vitest-environment jsdom
import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { CollegeMatchResults } from '@/components/match/college-match-results';
import { EMPTY_MATCH_OPTIONS, EMPTY_MATCH_PREFERENCES, type MatchResults } from '@/lib/college-match';

const mocks = vi.hoisted(() => ({ add: vi.fn(), remove: vi.fn() }));
vi.mock('@/hooks/use-comparison', () => ({
    useComparison: () => ({ ready: true, slugs: ['existing-college'], max: 4, add: mocks.add, remove: mocks.remove }),
}));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

const result: MatchResults = {
    total: 1, page: 1, totalPages: 1, capped: false,
    colleges: [{
        slug: 'new-college', name: 'New College', city: 'New Delhi', state: 'Delhi', ownership: 'Government',
        annualFee: null, budgetStatus: 'unknown', sourceNote: 'NIRF source reviewed; tuition not verified.',
    }],
};

describe('CollegeMatchResults', () => {
    it('shows honest fee gaps and links to both comparison and application planner', () => {
        mocks.add.mockReturnValue({ ok: true });
        render(<CollegeMatchResults result={result} preferences={{ ...EMPTY_MATCH_PREFERENCES, annualBudget: 100000 }} options={EMPTY_MATCH_OPTIONS} />);
        const card = screen.getByRole('article');
        expect(within(card).getByText('Budget fit not confirmed')).toBeInTheDocument();
        expect(within(card).getByText('Annual tuition not verified')).toBeInTheDocument();
        fireEvent.click(within(card).getByRole('button', { name: 'Add New College to comparison' }));
        expect(mocks.add).toHaveBeenCalledWith('new-college');
        expect(screen.getByRole('status')).toHaveTextContent('New College added');
        expect(screen.getByRole('link', { name: /Compare selected/ })).toHaveAttribute('href', '/compare-colleges?colleges=existing-college');
        expect(screen.getByRole('link', { name: 'Open admission planner' })).toHaveAttribute('href', '/admission-planner');
        expect(within(card).getByRole('link', { name: 'Plan application' })).toHaveAttribute('href', '/admission-planner?college=new-college#catalogue-import');
    });

    it('does not present fabricated filler colleges when the selected preferences have no matches', () => {
        render(<CollegeMatchResults result={{ ...result, total: 0, colleges: [] }} preferences={EMPTY_MATCH_PREFERENCES} options={EMPTY_MATCH_OPTIONS} />);
        expect(screen.getByText('No published colleges match these preferences')).toBeInTheDocument();
        expect(screen.queryByRole('article')).not.toBeInTheDocument();
    });
});
