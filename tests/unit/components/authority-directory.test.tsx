// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { AuthorityDirectory } from '@/components/counselling-authorities/authority-directory';
import { reviewedCounsellingRoutes } from '@/lib/counselling-authorities';
afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); });
describe('counselling directory filters and links', () => {
    it('filters selected state and programme routes only, with transparent empty results', () => {
        const fetch = vi.fn();
        vi.stubGlobal('fetch', fetch);
        const storage = vi.spyOn(Storage.prototype, 'setItem');
        render(<AuthorityDirectory routes={reviewedCounsellingRoutes()} />);
        expect(screen.getByRole('status')).toHaveTextContent('15 of 15 reviewed routes');
        fireEvent.change(screen.getByLabelText('State / UT'), { target: { value: 'bihar' } });
        expect(screen.getByRole('status')).toHaveTextContent('1 of 15');
        expect(screen.getByRole('heading', { name: 'BCECEB / UGEAC' })).toBeInTheDocument();
        fireEvent.change(screen.getByLabelText('Programme area'), { target: { value: 'Medical & dental' } });
        expect(screen.getByText(/does not mean counselling is unavailable/)).toBeInTheDocument();
        fireEvent.click(screen.getByRole('button', { name: 'Show all reviewed routes' }));
        expect(screen.getByRole('status')).toHaveTextContent('15 of 15');
        expect(fetch).not.toHaveBeenCalled(); expect(storage).not.toHaveBeenCalled();
    });
    it('source-links national cards and never asserts an unverified live opening', () => {
        render(<AuthorityDirectory routes={reviewedCounsellingRoutes()} />);
        fireEvent.change(screen.getByLabelText('Authority scope'), { target: { value: 'national' } });
        expect(screen.getByLabelText('State / UT')).toBeDisabled();
        fireEvent.change(screen.getByLabelText('Programme area'), { target: { value: 'Medical & dental' } });
        expect(screen.getByRole('status')).toHaveTextContent('2 of 15');
        const cards = screen.getAllByRole('article');
        expect(within(cards[0]).getByRole('heading', { name: /MCC undergraduate/ })).toBeInTheDocument();
        expect(within(cards[0]).getByRole('link', { name: /Visit MCC undergraduate/ })).toHaveAttribute('href', 'https://mcc.nic.in/ug-medical-counselling/');
        expect(within(cards[0]).getByRole('link', { name: /Visit MCC undergraduate/ })).toHaveAttribute('referrerpolicy', 'no-referrer');
        expect(within(cards[0]).getByText(/Current opening dates, fees and seat availability are not verified/)).toBeInTheDocument();
    });
});
