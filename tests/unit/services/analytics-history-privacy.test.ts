import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ top: vi.fn() }));
vi.mock('@/db/repositories/analytics.repository', () => ({
    aggregateTopPages: mocks.top,
    aggregateEventCounts: vi.fn(), aggregateEventTrend: vi.fn(),
    aggregateTopSearchTerms: vi.fn(), aggregateZeroResultTerms: vi.fn(),
}));
import { getTopPages } from '@/services/analytics.service';

describe('historical report service boundary', () => {
    beforeEach(() => vi.resetAllMocks());
    it('does not pass contaminated paths or create a fake homepage label', async () => {
        mocks.top.mockResolvedValue([
            { _id: '/admin/leads/synthetic-private-id', count: 100 },
            { _id: '/dashboard/synthetic-private-id', count: 90 },
            { _id: '/%61dmin', count: 80 },
            { _id: '', count: 70 }, { _id: null, count: 60 },
            { _id: '/colleges/fixture?secret', count: 50 },
            { _id: '/colleges/fixture', count: 2, extra: 'synthetic-hidden-field' },
        ]);
        expect(await getTopPages(30, 12)).toEqual([{ _id: '/colleges/fixture', count: 2 }]);
        expect(mocks.top).toHaveBeenCalledExactlyOnceWith(expect.any(Date), 12);
    });
});
