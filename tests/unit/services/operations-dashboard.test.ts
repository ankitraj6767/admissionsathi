import { describe, expect, it, vi } from 'vitest';
import { getOperationsDashboard, loadOperationsDashboardPanels } from '@/services/admin/operations-dashboard.service';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { markReadFailure } from '@/lib/db-read-context';

const mocks = vi.hoisted(() => ({
    users: vi.fn(async () => 1),
    colleges: vi.fn(async () => 1),
    recentColleges: vi.fn(async () => []),
    courses: vi.fn(async () => 1),
    exams: vi.fn(async () => 1),
    examDates: vi.fn(async () => []),
    draftArticles: vi.fn(async () => 1),
    reviews: vi.fn(async () => 1),
    recentArticles: vi.fn(async () => []),
    leads: vi.fn(async () => 1),
    leadSources: vi.fn(async () => []),
    leadTrend: vi.fn(async () => []),
    recentLeads: vi.fn(async () => ({
        items: [{
            _id: 'lead-test',
            name: 'Example Student',
            phone: 'not-for-dashboard',
            email: 'not-for-dashboard@example.invalid',
            source: 'contact',
            status: 'new',
            createdAt: new Date('2026-01-01T00:00:00Z'),
        }],
    })),
    bookings: vi.fn(async () => 1),
    predictors: vi.fn(async () => 1),
    searches: vi.fn(async () => 1),
    events: vi.fn(async () => []),
    topPages: vi.fn(async () => []),
}));

vi.mock('@/lib/cache', () => ({
    CACHE_TAGS: { adminCounts: 'admin-counts' },
    CACHE_TTL: { short: 60 },
    cached: <T>(load: T) => load,
}));
vi.mock('@/db/repositories/user.repository', () => ({ countUsers: mocks.users }));
vi.mock('@/db/repositories/college.repository', () => ({
    countColleges: mocks.colleges, listRecentlyUpdatedColleges: mocks.recentColleges,
}));
vi.mock('@/db/repositories/course.repository', () => ({ countPublishedCourses: mocks.courses }));
vi.mock('@/db/repositories/exam.repository', () => ({
    countPublishedExams: mocks.exams, listUpcomingExamDates: mocks.examDates,
}));
vi.mock('@/db/repositories/content.repository', () => ({
    countDraftArticles: mocks.draftArticles, countPendingReviews: mocks.reviews,
    listRecentlyUpdatedArticles: mocks.recentArticles,
}));
vi.mock('@/db/repositories/lead.repository', () => ({
    countLeads: mocks.leads, leadCountsBySource: mocks.leadSources,
    leadTrend: mocks.leadTrend, listLeads: mocks.recentLeads,
}));
vi.mock('@/db/repositories/counsellor.repository', () => ({ countBookings: mocks.bookings }));
vi.mock('@/db/repositories/predictor.repository', () => ({ countPredictorSessions: mocks.predictors }));
vi.mock('@/db/repositories/system.repository', () => ({ countSearchQueries: mocks.searches }));
vi.mock('@/services/analytics.service', () => ({ getEventCounts: mocks.events, getTopPages: mocks.topPages }));
vi.mock('@/db/repositories/base.repository', () => ({ toPlain: <T>(value: T) => value }));

describe('permission-scoped admin operations dashboard', () => {
    it('does not start any protected database query for an actor with no permissions', async () => {
        const result = await getOperationsDashboard({ permissions: [] });
        expect(Object.values(result).every((value) => value === undefined)).toBe(true);
        for (const loader of Object.values(mocks)) expect(loader).not.toHaveBeenCalled();
    });

    it('permits analytics without granting access to CRM records or unrelated admin modules', async () => {
        const result = await getOperationsDashboard({ permissions: ['analytics.view'] });
        expect(result.searches).toEqual({ total: 1, zeroResults: 1 });
        expect(result.events).toEqual([]);
        expect(result.leadMetrics).toBeUndefined();
        expect(result.recentLeads).toBeUndefined();
        expect(mocks.recentLeads).not.toHaveBeenCalled();
        expect(mocks.leads).not.toHaveBeenCalled();
        expect(mocks.users).not.toHaveBeenCalled();
        expect(mocks.colleges).not.toHaveBeenCalled();
    });

    it('provides only limited enquiry detail to permitted CRM roles', async () => {
        const result = await getOperationsDashboard({ permissions: ['lead.read'] });
        expect(mocks.recentLeads).toHaveBeenCalledWith({ pageSize: 6 });
        expect(result.recentLeads).toEqual([{
            id: 'lead-test', name: 'Example Student', source: 'contact',
            status: 'new', createdAt: '2026-01-01T00:00:00.000Z',
        }]);
        expect(result.searches).toBeUndefined();
    });

    it('counts exact sample notices and missing provenance without asserting real-world accuracy', async () => {
        const result = await getOperationsDashboard({ permissions: ['college.read'] });
        expect(result.collegeHealth).toEqual({ total: 1, unverified: 1, missingSource: 1, demo: 1 });
        expect(mocks.colleges).toHaveBeenCalledWith({
            status: 'published', isDeleted: { $ne: true }, dataSourceNote: DEMO_DATA_NOTICE,
        });
        expect(mocks.recentArticles).not.toHaveBeenCalled();
    });

    it('makes lead-review work available while unrelated college and lifetime lead counts are pending, without duplicate reads', async () => {
        let finishCollege!: (value: number) => void;
        let finishLead!: (value: number) => void;
        const collegeCount = new Promise<number>(resolve => { finishCollege = resolve; });
        const leadCount = new Promise<number>(resolve => { finishLead = resolve; });
        const previousLeadCalls = mocks.leads.mock.calls.length;
        const previousCollegeCalls = mocks.colleges.mock.calls.length;
        mocks.colleges.mockImplementationOnce(() => collegeCount);
        // The first lead read is the new-lead counter; hold only the second
        // (lifetime total), leaving independently scoped work accessible.
        mocks.leads.mockResolvedValueOnce(3).mockImplementationOnce(() => leadCount);
        const panels = loadOperationsDashboardPanels({ permissions: ['lead.read', 'college.read'] });
        let overviewResolved = false;
        void panels.overview.then(() => { overviewResolved = true; });
        try {
            const tasks = await panels.actionInbox;
            expect(tasks.newLeads).toBe(3);
            expect(tasks.reviewsPending).toBeUndefined();
            expect(tasks.bookings).toBeUndefined();
            expect(overviewResolved).toBe(false);
            expect(mocks.leads.mock.calls.length - previousLeadCalls).toBe(4);
            expect(mocks.colleges.mock.calls.length - previousCollegeCalls).toBe(4);
        } finally {
            finishCollege(1);
            finishLead(1);
        }
        expect((await panels.overview).leadMetrics?.newLeads).toBe(3);
    });

    it('distinguishes a failed read and a legitimate zero count', async () => {
        mocks.courses.mockImplementationOnce(async () => { markReadFailure(); return 0; });
        expect((await getOperationsDashboard({ permissions: ['course.read'] })).courses).toBeNull();
        mocks.courses.mockResolvedValueOnce(0);
        expect((await getOperationsDashboard({ permissions: ['course.read'] })).courses).toBe(0);
    });
});
