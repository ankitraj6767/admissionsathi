import 'server-only';
import { countSearchQueries } from '@/db/repositories/system.repository';
import { countPredictorSessions } from '@/db/repositories/predictor.repository';
import { countBookings } from '@/db/repositories/counsellor.repository';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';

/**
 * Only the three non-lead counts shown in the analytics funnel. The page already
 * needs the exact status aggregate for its lead pipeline; use that same result
 * for lead total/converted rather than querying all platform dashboard counts.
 *
 * Call only after the analytics.view page guard. The cached output contains
 * platform-wide numeric aggregates, not actor-specific or individual records.
 */
export const getAnalyticsFunnelCounts = cached(async () => {
    const [searches, predictorSessions, bookings] = await Promise.all([
        countSearchQueries({}),
        countPredictorSessions({}),
        countBookings({}),
    ]);
    return { searches, predictorSessions, bookings };
}, ['admin-analytics-funnel-counts-v1'], {
    tags: [CACHE_TAGS.adminCounts],
    revalidate: CACHE_TTL.short,
});
