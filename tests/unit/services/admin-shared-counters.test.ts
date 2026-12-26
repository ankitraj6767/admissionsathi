import { describe, expect, it, vi } from 'vitest';
import { markReadFailure } from '@/lib/db-read-context';

// Exercise the real cached() wrapper's in-flight load sharing, while replacing
// Next's durable storage backend so the fixture cannot reach a network cache.
vi.mock('next/cache', () => ({ unstable_cache: (load: unknown) => load }));
vi.mock('next/server', () => ({ after: vi.fn() }));
const mocks = vi.hoisted(() => ({
    leads: vi.fn(), reviews: vi.fn(), drafts: vi.fn(), users: vi.fn(), colleges: vi.fn(), courses: vi.fn(),
}));
vi.mock('@/db/repositories/lead.repository', () => ({ countLeads: mocks.leads, leadTrend: async () => [], leadCountsBySource: async () => [], listLeads: async () => ({ items: [] }) }));
vi.mock('@/db/repositories/content.repository', () => ({ countPendingReviews: mocks.reviews, countDraftArticles: mocks.drafts, countArticles: vi.fn(), countPublishedArticles: vi.fn(), listRecentlyUpdatedArticles: async () => [] }));
vi.mock('@/db/repositories/user.repository', () => ({ countUsers: mocks.users }));
vi.mock('@/db/repositories/college.repository', () => ({ countColleges: mocks.colleges, countPublishedColleges: vi.fn(), listRecentlyUpdatedColleges: async () => [] }));
vi.mock('@/db/repositories/course.repository', () => ({ countPublishedCourses: mocks.courses }));
vi.mock('@/db/repositories/exam.repository', () => ({ countPublishedExams: vi.fn(), listUpcomingExamDates: async () => [] }));
vi.mock('@/db/repositories/counsellor.repository', () => ({ countBookings: vi.fn() }));
vi.mock('@/db/repositories/predictor.repository', () => ({ countPredictorSessions: vi.fn() }));
vi.mock('@/db/repositories/system.repository', () => ({ countSearchQueries: vi.fn() }));
vi.mock('@/db/repositories/site.repository', () => ({ countActiveRedirects: vi.fn() }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: <T>(value: T) => value }));
vi.mock('@/services/analytics.service', () => ({ getEventCounts: vi.fn(), getTopPages: vi.fn() }));

import { getAdminBadgeCounts } from '@/services/admin/dashboard.service';
import { getOperationsDashboard } from '@/services/admin/operations-dashboard.service';

const permissions = { permissions: ['lead.read', 'review.moderate', 'article.read'] };
const access = { leads: true, reviews: true, articles: true };

function deferred<T>() {
    let resolve!: (value: T) => void;
    const promise = new Promise<T>((done) => { resolve = done; });
    return { promise, resolve };
}

describe('shared admin numeric sidebar and dashboard counters', () => {
    it('one cold in-flight query per shared metric, with no actor data cache', async () => {
        const newLeads = deferred<number>();
        const pending = deferred<number>();
        const draft = deferred<number>();
        mocks.leads.mockImplementation((filter: { status?: string }) => filter.status === 'new' ? newLeads.promise : Promise.resolve(10));
        mocks.reviews.mockReturnValue(pending.promise); mocks.drafts.mockReturnValue(draft.promise);
        const sidebar = getAdminBadgeCounts(access);
        const dashboard = getOperationsDashboard(permissions);
        try {
            await vi.waitFor(() => {
                expect(mocks.leads.mock.calls.filter(([filter]) => filter.status === 'new')).toHaveLength(1);
                expect(mocks.reviews).toHaveBeenCalledOnce();
                expect(mocks.drafts).toHaveBeenCalledOnce();
            });
        } finally { newLeads.resolve(3); pending.resolve(7); draft.resolve(5); }
        expect(await sidebar).toEqual({ newLeads: 3, pendingReviews: 7, draftContent: 5 });
        expect(await dashboard).toMatchObject({ leadMetrics: { newLeads: 3 }, reviewsPending: 7, articleDrafts: 5 });
        for (const loader of [mocks.users, mocks.colleges, mocks.courses]) expect(loader).not.toHaveBeenCalled();
    });

    it('preserves per-read health reporting for a shared failed count; no false dashboard zero', async () => {
        mocks.reviews.mockImplementationOnce(async () => { markReadFailure(); return 0; });
        const [sidebar, dashboard] = await Promise.all([
            getAdminBadgeCounts({ leads: false, reviews: true, articles: false }),
            getOperationsDashboard({ permissions: ['review.moderate'] }),
        ]);
        expect(mocks.reviews).toHaveBeenCalledOnce();
        expect(sidebar.pendingReviews).toBe(0); // a missing badge, not a reported count
        expect(dashboard.reviewsPending).toBeNull(); // explicit unavailable
        expect(mocks.leads).not.toHaveBeenCalled();
        expect(mocks.drafts).not.toHaveBeenCalled();
    });

    it('does not read any protected counter for denied scopes', async () => {
        expect(await getAdminBadgeCounts({ leads: false, reviews: false, articles: false })).toEqual({ newLeads: 0, pendingReviews: 0, draftContent: 0 });
        await getOperationsDashboard({ permissions: [] });
        for (const loader of [mocks.leads, mocks.reviews, mocks.drafts, mocks.users, mocks.colleges, mocks.courses]) expect(loader).not.toHaveBeenCalled();
    });
});
