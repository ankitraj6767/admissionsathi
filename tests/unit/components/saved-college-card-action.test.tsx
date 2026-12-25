// @vitest-environment jsdom
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
const mock = vi.hoisted(() => ({ action: vi.fn(), track: vi.fn() }));
vi.mock('@/actions/saved.actions', () => ({ toggleSavedItemAction: mock.action }));
vi.mock('@/hooks/use-comparison', () => ({ useComparison: () => ({ has: () => false, toggle: () => ({ ok: true }), slugs: [] }) }));
vi.mock('@/lib/analytics/client', () => ({ track: mock.track }));
import { CollegeCardActions } from '@/components/colleges/college-card-actions';

describe('college card saved desired state', () => {
    it('initial Save ensures existing item, second explicit Remove removes it; no false new-save analytics', async () => {
        mock.action.mockResolvedValueOnce({ ok: true, data: { saved: true, changed: false } }).mockResolvedValueOnce({ ok: true, data: { saved: false, changed: true } });
        render(<CollegeCardActions id="first" slug="college-first" name="First" />);
        fireEvent.click(screen.getByRole('button', { name: 'Save college to your account' }));
        const removed = await screen.findByRole('button', { name: 'Remove from saved items' });
        expect(mock.action.mock.calls[0][0]).toMatchObject({ entityId: 'first', desiredSaved: true });
        expect(mock.track).not.toHaveBeenCalled();
        await waitFor(() => expect(removed).toBeEnabled());
        fireEvent.click(removed);
        await screen.findByRole('button', { name: 'Save college to your account' });
        expect(mock.action.mock.calls[1][0]).toMatchObject({ entityId: 'first', desiredSaved: false });
    });
    it('does not transfer one college saved state to a different entity when component is reused', async () => {
        mock.action.mockReset().mockResolvedValue({ ok: true, data: { saved: true, changed: true } });
        const { rerender } = render(<CollegeCardActions id="first" slug="college-first" name="First" />);
        fireEvent.click(screen.getByRole('button', { name: 'Save college to your account' }));
        await screen.findByRole('button', { name: 'Remove from saved items' });
        rerender(<CollegeCardActions id="second" slug="college-second" name="Second" />);
        fireEvent.click(screen.getByRole('button', { name: 'Save college to your account' }));
        expect(mock.action.mock.calls[1][0]).toMatchObject({ entityId: 'second', desiredSaved: true });
        expect(JSON.stringify(mock.track.mock.calls)).not.toContain('college-first');
    });
});
