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
        expect(screen.getAllByText('Not reported')).toHaveLength(1); // one adaptive semantic table
        expect(screen.getAllByText('₹ 0')).toHaveLength(1);
        expect(screen.queryByText('Lower reported rank')).not.toBeInTheDocument();
        expect(screen.getByText('Source not confirmed')).toBeInTheDocument();
    });

    it('reports field coverage without treating it as verified and provides detail links', () => {
        render(<ComparisonMatrix comparison={comparison} />);
        expect(screen.getByText('3 of 3 fields reported')).toBeInTheDocument();
        expect(screen.getByText('2 of 3 fields reported')).toBeInTheDocument();
        for(const [slug,name] of [['a','College A'],['b','College B']])for(const topic of ['courses','fees','placements','reviews']){
            expect(screen.getByRole('link',{name:topic+' for '+name})).toHaveAttribute('href','/colleges/'+slug+'/'+topic);
        }
        expect(screen.getByRole('region',{name:'Comparison metric filters'})).toHaveAttribute('tabindex','-1');
        expect(screen.getByRole('link',{name:'Edit shortlist'})).toHaveAttribute('href','#comparison-selection');
        expect(screen.getByRole('region', { name: 'Scrollable college comparison table' })).toHaveAttribute('tabindex', '0');
        expect(screen.getAllByRole('table')).toHaveLength(1);
    });

    it('switches topics via keyboard-capable pressed buttons and restores all rows', () => {
        render(<ComparisonMatrix comparison={comparison} />);
        const fees = screen.getByRole('button', { name: 'Fees' });
        fireEvent.click(fees);
        expect(fees).toHaveAttribute('aria-pressed', 'true');
        expect(screen.queryByText('NIRF overall rank')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'All topics' }));
        expect(screen.getAllByText('NIRF overall rank')).toHaveLength(1);
    });

    it('only highlights a like-for-like rank with exact official category source links',()=>{
        const supported=structuredClone(comparison);
        const rank=supported.rows[1];
        rank.comparisonKeys=['2025:overall','2025:overall'];
        rank.sourceUrls=['https://www.nirfindia.org/Rankings/2025/OverallRanking.html','https://www.nirfindia.org/Rankings/2025/OverallRanking.html'];
        const {rerender}=render(<ComparisonMatrix comparison={supported}/>);
        expect(screen.getByText('Lower reported rank among matched scopes')).toBeInTheDocument();
        expect(screen.getAllByRole('link',{name:/Official NIRF table/})).toHaveLength(2);
        const mismatch=structuredClone(supported);mismatch.rows[1].sourceUrls![1]='https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html';
        rerender(<ComparisonMatrix comparison={mismatch}/>);
        expect(screen.queryByText('Lower reported rank among matched scopes')).not.toBeInTheDocument();
        expect(screen.getAllByRole('link',{name:/Official NIRF table/})).toHaveLength(1);
    });

    it('filters rows by difference and topic with a reset for identical results', () => {
        render(<ComparisonMatrix comparison={comparison} />);
        fireEvent.click(screen.getByRole('checkbox', { name: 'Only show differences' }));
        expect(screen.queryByText('Ranking year')).not.toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Topic'), { target: { value: 'Fees' } });
        expect(screen.queryByText('NIRF overall rank')).not.toBeInTheDocument();
        expect(screen.getAllByText('Listed annual fee')).toHaveLength(1);
        expect(screen.getByRole('status')).toHaveTextContent('1 comparison metric');
    });
});
