// @vitest-environment jsdom
import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { ComparisonPayload } from '@/services/comparison.service';
import { ComparisonMatrix } from '@/components/colleges/comparison-matrix';

vi.mock('next/image', () => ({ default: () => <span aria-hidden="true" /> }));
vi.mock('@/components/ui/intent-link', () => ({ IntentLink: ({ href, children }: { href: string; children: React.ReactNode }) => <a href={href}>{children}</a> }));

const comparison: ComparisonPayload = {
    colleges: [
        { id: 'a', slug: 'a', name: 'College A', location: 'Delhi', sourceStatus: 'source-recorded' },
        { id: 'b', slug: 'b', name: 'College B', location: 'Pune', sourceStatus: 'unverified' },
    ],
    rows: [
        { group: 'Fees', label: 'Listed annual fee', values: [0, null] },
        { group: 'Ranking', label: 'NIRF overall rank', values: [2, 8], higherIsBetter: false, comparisonKeys: ['2025:overall', null] },
        { group: 'Ranking', label: 'Ranking year', values: [2025, 2025] },
    ],
};

describe('ComparisonMatrix', () => {
    it('shows missing metrics instead of zeros and does not crown an unverified ranking', () => {
        render(<ComparisonMatrix comparison={comparison} />);
        expect(screen.getAllByText('Not reported')).toHaveLength(2); // mobile + desktop
        expect(screen.getAllByText('₹ 0')).toHaveLength(2);
        expect(screen.queryByText('Lower reported rank')).not.toBeInTheDocument();
        expect(screen.getByText('Source not confirmed')).toBeInTheDocument();
    });

    it('reports field coverage without treating it as verified and provides detail links', () => {
        render(<ComparisonMatrix comparison={comparison} />);
        expect(screen.getByText('3 of 3 fields reported')).toBeInTheDocument();
        expect(screen.getByText('2 of 3 fields reported')).toBeInTheDocument();
        expect(screen.getAllByRole('link', { name: 'fees' }).map((link) => link.getAttribute('href'))).toEqual(['/colleges/a/fees', '/colleges/b/fees']);
        expect(screen.getByRole('region', { name: 'Scrollable college comparison table' })).toHaveAttribute('tabindex', '0');
    });

    it('switches topics via keyboard-capable pressed buttons and restores all rows', () => {
        render(<ComparisonMatrix comparison={comparison} />);
        const fees = screen.getByRole('button', { name: 'Fees' });
        fireEvent.click(fees);
        expect(fees).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByText('NIRF overall rank')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'All topics' }));
        expect(screen.getAllByText('NIRF overall rank')).toHaveLength(2);
    });

    it('filters rows by difference and topic with a reset for identical results', () => {
        render(<ComparisonMatrix comparison={comparison} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Only show differences' }));
        expect(screen.queryByText('Ranking year')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Fees' } });
        expect(screen.queryByText('NIRF overall rank')).not.toBeInTheDocument();
        expect(screen.getAllByText('Listed annual fee')).toHaveLength(2);
        expect(screen.getByRole('status')).toHaveTextContent('1 comparison metric');
    });
});
