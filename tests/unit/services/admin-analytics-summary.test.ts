import { describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({ searches: vi.fn(), predictors: vi.fn(), bookings: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({ countSearchQueries: mocks.searches }));
vi.mock('@/db/repositories/predictor.repository', () => ({ countPredictorSessions: mocks.predictors }));
vi.mock('@/db/repositories/counsellor.repository', () => ({ countBookings: mocks.bookings }));
vi.mock('@/lib/cache', () => ({ cached: (callback: unknown) => callback, CACHE_TAGS: { adminCounts: 'admin' }, CACHE_TTL: { short: 60 } }));
import { getAnalyticsFunnelCounts } from '@/services/admin/analytics-summary.service';

describe('admin analytics funnel query budget', () => {
    it('reads just the three required non-lead metrics, without platform-wide dashboard counts', async () => {
        mocks.searches.mockResolvedValue(11); mocks.predictors.mockResolvedValue(23); mocks.bookings.mockResolvedValue(4);
        expect(await getAnalyticsFunnelCounts()).toEqual({ searches: 11, predictorSessions: 23, bookings: 4 });
        for (const fn of [mocks.searches, mocks.predictors, mocks.bookings]) expect(fn).toHaveBeenCalledExactlyOnceWith({});
    });
});
