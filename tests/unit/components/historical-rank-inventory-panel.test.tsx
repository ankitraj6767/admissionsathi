// @vitest-environment jsdom

import { cleanup, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HistoricalRankInventoryPanel } from '@/components/admin/historical-rank-inventory-panel';

vi.mock('@/services/admin/historical-rank-inventory.service', () => ({
    getHistoricalRankInventory: vi.fn(), HISTORICAL_RANK_INVENTORY_LIMITS: { cohorts: 128, observations: 10_000 },
}));
afterEach(cleanup);

describe('historical rank inventory panel', () => {
    it('makes missing collection distinct from an empty physical collection and never claims predictor activation', () => {
        const { container } = render(<HistoricalRankInventoryPanel report={{
            cohorts: { state: 'absent' }, observations: { state: 'counted', count: 0, shapeMatches: 0 },
        }} />);
        const region = screen.getByRole('region', { name: 'Separate historical rank evidence inventory' });
        expect(within(region).getByText('Collection absent')).toBeInTheDocument();
        expect(within(region).getByText('0 stored documents')).toBeInTheDocument();
        expect(within(region).getByText('Collection exists but is empty.')).toBeInTheDocument();
        expect(within(region).getByText(/No predictor is enabled by this check/)).toBeInTheDocument();
        expect(container.querySelector('button')).toBeNull();
    });
    it('renders observed counts without treating shape as authenticity and reports cap explicitly', () => {
        render(<HistoricalRankInventoryPanel report={{
            cohorts: { state: 'counted', count: 2, shapeMatches: 1 }, observations: { state: 'above-limit', lowerBound: 10001 },
        }} />);
        expect(screen.getByText('2 stored documents')).toBeInTheDocument();
        expect(screen.getByText('Schema shape matches: 1 of 2 · Outside schema: 1')).toBeInTheDocument();
        expect(screen.getByText('At least 10,001 documents')).toBeInTheDocument();
        expect(screen.getByText(/Beyond the 10,000-document read cap/)).toBeInTheDocument();
        expect(screen.getByText(/Shape checks do not verify source authenticity/)).toBeInTheDocument();
    });
    it('does not mislabel an unavailable or unexpected namespace as absent', () => {
        render(<HistoricalRankInventoryPanel report={{
            cohorts: { state: 'unavailable' }, observations: { state: 'unexpected-namespace' },
        }} />);
        expect(screen.getByText('Check unavailable')).toBeInTheDocument();
        expect(screen.getByText('Unexpected namespace type')).toBeInTheDocument();
        expect(screen.queryByText('Collection absent')).not.toBeInTheDocument();
        expect(screen.queryByText(/^\d[\d,]* stored documents?$/)).not.toBeInTheDocument();
    });
});
