import 'server-only';

import type { Permission } from '@/config/permissions';
import { DEMO_DATA_NOTICE } from '@/config/constants';
import { can, type SessionActor } from '@/lib/auth/rbac';
import { CACHE_TAGS, CACHE_TTL, cached } from '@/lib/cache';
import { getAdminNewLeadCount, getAdminPendingReviewCount, getAdminDraftArticleCount } from './admin-counters.service';
import { withHealthyReads } from '@/lib/db-read-context';
import { countUsers } from '@/db/repositories/user.repository';
import {
    countColleges,
    listRecentlyUpdatedColleges,
} from '@/db/repositories/college.repository';
import { countPublishedCourses } from '@/db/repositories/course.repository';
import { countPublishedExams, listUpcomingExamDates } from '@/db/repositories/exam.repository';
import {
    listRecentlyUpdatedArticles,
} from '@/db/repositories/content.repository';
import {
    countLeads,
    leadCountsBySource,
    leadTrend,
    listLeads,
} from '@/db/repositories/lead.repository';
import { countBookings } from '@/db/repositories/counsellor.repository';
import { countPredictorSessions } from '@/db/repositories/predictor.repository';
import { countSearchQueries } from '@/db/repositories/system.repository';
import { getEventCounts, getTopPages } from '@/services/analytics.service';
import { toPlain } from '@/db/repositories/base.repository';

/**
 * undefined = unauthorized (never start the loader), null = read unavailable,
 * and a value = successful read. An unavailable database must not look like
 * a healthy platform with zero records.
 */
async function permittedRead<T>(
    actor: Pick<SessionActor, 'permissions'>,
    permission: Permission,
    load: () => Promise<T>,
): Promise<T | null | undefined> {
    if (!can(actor, permission)) return undefined;
    try {
        return await withHealthyReads(load);
    } catch {
        return null;
    }
}

const cacheOptions = { tags: [CACHE_TAGS.adminCounts], revalidate: CACHE_TTL.short };

const countUsersForDashboard = cached(
    () => countUsers({ isDeleted: { $ne: true } }),
    ['operations-users'],
    cacheOptions,
);

const countCoursesForDashboard = cached(
    countPublishedCourses,
    ['operations-courses'],
    cacheOptions,
);

const countExamsForDashboard = cached(
    countPublishedExams,
    ['operations-exams'],
    cacheOptions,
);

const countPredictorsForDashboard = cached(
    () => countPredictorSessions({}),
    ['operations-predictors'],
    cacheOptions,
);

/** Published means the content state, not evidence of accuracy. */
const getCollegeHealth = cached(
    async () => {
        const published = { status: 'published', isDeleted: { $ne: true } } as const;
        const [total, unverified, missingSource, demo] = await Promise.all([
            countColleges(published),
            countColleges({ ...published, isVerified: { $ne: true } }),
            countColleges({ ...published, $or: [{ dataSourceNote: { $in: [null, ''] } }, { dataSourceNote: /^\s*$/ }] }),
            countColleges({ ...published, dataSourceNote: DEMO_DATA_NOTICE }),
        ]);
        return { total, unverified, missingSource, demo };
    },
    ['operations-college-health-v1'],
    cacheOptions,
);

const loadLeadMetrics = cached(
    async () => {
        const active = { isDeleted: { $ne: true } };
        const weekAgo = new Date(Date.now() - 7 * 86_400_000);
        const [total, converted, last7Days] = await Promise.all([
            countLeads(active),
            countLeads({ ...active, status: 'converted' }),
            countLeads({ ...active, createdAt: { $gte: weekAgo } }),
        ]);
        return { total, last7Days, conversionRate: total ? (converted / total) * 100 : 0 };
    },
    ['operations-lead-metrics-v2'],
    cacheOptions,
);

const getBookingMetrics = cached(
    async () => {
        const [total, upcoming] = await Promise.all([
            countBookings({}),
            countBookings({
                scheduledAt: { $gte: new Date() },
                status: { $in: ['requested', 'confirmed', 'rescheduled'] },
            }),
        ]);
        return { total, upcoming };
    },
    ['operations-bookings'],
    cacheOptions,
);

const getSearchMetrics = cached(
    async () => {
        const [total, zeroResults] = await Promise.all([
            countSearchQueries({}),
            countSearchQueries({ zeroResults: true }),
        ]);
        return { total, zeroResults };
    },
    ['operations-searches'],
    cacheOptions,
);

/**
 * Start permission-scoped reads together, but expose independent panel promises.
 * A slow analytics aggregation must not keep the action inbox or current
 * catalogue counts hidden. These promise objects are request-local, never a
 * shared cache of an actor or private records.
 */
export function loadOperationsDashboardPanels(actor: Pick<SessionActor, 'permissions'>) {
    // Start each aggregate exactly once. The narrow action inbox can resolve
    // without waiting for unrelated catalogue counts or lifetime lead metrics.
    const newLeads = permittedRead(actor, 'lead.read', getAdminNewLeadCount);
    const leadBase = permittedRead(actor, 'lead.read', loadLeadMetrics);
    const leadMetrics = Promise.all([leadBase, newLeads]).then(([metrics, pending]) => {
        if (metrics === undefined || pending === undefined) return undefined;
        if (metrics === null || pending === null) return null;
        return { ...metrics, newLeads: pending };
    });
    const bookings = permittedRead(actor, 'counselling.read', getBookingMetrics);
    const searches = permittedRead(actor, 'analytics.view', getSearchMetrics);
    const reviewsPending = permittedRead(actor, 'review.moderate', getAdminPendingReviewCount);
    const articleDrafts = permittedRead(actor, 'article.read', getAdminDraftArticleCount);
    const actionInbox = Promise.all([newLeads, bookings, searches, reviewsPending, articleDrafts])
        .then(([newLeads, bookings, searches, reviewsPending, articleDrafts]) =>
            ({ newLeads, bookings, searches, reviewsPending, articleDrafts }));
    const overview = Promise.all([
        permittedRead(actor, 'users.read', countUsersForDashboard),
        permittedRead(actor, 'college.read', getCollegeHealth),
        permittedRead(actor, 'course.read', countCoursesForDashboard),
        permittedRead(actor, 'exam.read', countExamsForDashboard),
        leadMetrics,
        bookings,
        permittedRead(actor, 'predictor.read', countPredictorsForDashboard),
        searches,
    ]).then(([users, collegeHealth, courses, exams, leadMetrics, bookings, predictors, searches]) =>
        ({ users, collegeHealth, courses, exams, leadMetrics, bookings, predictors, searches }));
    const crm = Promise.all([
        leadMetrics,
        permittedRead(actor, 'lead.read', () => leadTrend(14)),
        permittedRead(actor, 'lead.read', () => leadCountsBySource(30)),
        permittedRead(actor, 'lead.read', async () =>
            (await listLeads({ pageSize: 6 })).items.map((lead) => ({
                id: String(lead._id),
                name: lead.name,
                source: lead.source,
                status: lead.status,
                createdAt: new Date(lead.createdAt).toISOString(),
            }))),
    ]).then(([leadMetrics, trend, sources, recentLeads]) => ({ leadMetrics, trend, sources, recentLeads }));
    const content = Promise.all([
        permittedRead(actor, 'exam.read', () => listUpcomingExamDates(6).then(toPlain)),
        permittedRead(actor, 'college.read', () => listRecentlyUpdatedColleges(5).then(toPlain)),
        permittedRead(actor, 'article.read', () => listRecentlyUpdatedArticles(5).then(toPlain)),
    ]).then(([examDates, recentColleges, recentArticles]) => ({ examDates, recentColleges, recentArticles }));
    const analytics = Promise.all([
        permittedRead(actor, 'analytics.view', () => getEventCounts(30)),
        permittedRead(actor, 'analytics.view', () => getTopPages(30, 8)),
    ]).then(([events, topPages]) => ({ events, topPages }));
    return { actionInbox, overview, crm, content, analytics };
}

/** Authorize each query before initiating it. No actor-specific data enters a cache. */
export async function getOperationsDashboard(actor: Pick<SessionActor, 'permissions'>) {
    const panels = loadOperationsDashboardPanels(actor);
    const [overview, { reviewsPending, articleDrafts }, crm, content, analytics] = await Promise.all([
        panels.overview, panels.actionInbox, panels.crm, panels.content, panels.analytics,
    ]);
    return { ...overview, reviewsPending, articleDrafts, ...crm, ...content, ...analytics };
}
