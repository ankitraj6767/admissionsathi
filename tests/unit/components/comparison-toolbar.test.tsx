// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ComparisonToolbar } from '@/components/colleges/comparison-toolbar';

const mocks = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn(), save: vi.fn() }));

vi.mock('next/navigation', () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock('@/hooks/use-comparison', () => ({
    useComparison: () => ({ slugs: ['saved-college'], ready: true, replace: mocks.replace, max: 4 }),
}));
vi.mock('@/actions/comparison.actions', () => ({ saveComparisonAction: mocks.save }));

describe('ComparisonToolbar URL selection', () => {
    it('does not merge a saved tray with a shared URL and removes exactly the displayed college', () => {
        render(<ComparisonToolbar initialSlugs={['first', 'second']} names={{ first: 'First College', second: 'Second College' }} canRestore={false} />);
        expect(screen.getByText('2/4 selected')).toBeInTheDocument();
        expect(screen.queryByText('saved college')).not.toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Remove First College from comparison' }));
        expect(mocks.replace).toHaveBeenCalledWith(['second']);
        expect(mocks.push).toHaveBeenCalledWith('/compare-colleges?colleges=second', { scroll: false });
    });

    it('allows resuming the stored tray explicitly from the empty base route', () => {
        render(<ComparisonToolbar initialSlugs={[]} />);
        expect(screen.getByText('0/4 selected')).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Resume comparison' }));
        expect(mocks.push).toHaveBeenCalledWith('/compare-colleges?colleges=saved-college', { scroll: false });
    });

    it('shares the visible URL selection rather than the local tray', async () => {
        mocks.save.mockResolvedValue({ ok: true, data: { shareId: 'share-id' } });
        render(<ComparisonToolbar initialSlugs={['first', 'second']} canRestore={false} />);
        fireEvent.click(screen.getByRole('button', { name: 'Share' }));
        await waitFor(() => expect(mocks.save).toHaveBeenCalledWith({ slugs: ['first', 'second'] }));
        const share = await screen.findByLabelText('Comparison share URL');
        expect((share as HTMLInputElement).value).toContain('/compare-colleges?share=share-id');
    });
});
