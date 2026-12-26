import type { Metadata } from 'next';
import { publicAnalyticsPageRows } from '@/lib/search-privacy';
import { Suspense } from 'react';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { AdminContentLoading } from '@/components/admin/admin-content-loading';
import { SectionCard } from '@/components/shared/content-blocks';
import { EventBarChart, LeadTrendChart, SourceBreakdownChart } from '@/components/admin/dashboard-charts-lazy';
import { Badge, EmptyState, IconTile } from '@/components/ui/primitives';
import { getEventCounts, getEventTrend, getTopPages } from '@/services/analytics.service';
import { getAnalyticsFunnelCounts } from '@/services/admin/analytics-summary.service';
import { leadCountsBySource, leadCountsByStatus, leadTrend } from '@/db/repositories/lead.repository';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { LEAD_STATUS_LABELS, type LeadStatus } from '@/config/constants';
import { requirePermissionPage } from '@/lib/auth/session';
import { withHealthyReads } from '@/lib/db-read-context';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Analytics' };

function safeRead<T>(load: () => Promise<T>): Promise<T | null> {
    return withHealthyReads(load).catch(() => null);
}
type Read<T extends (...args: never[]) => Promise<unknown>> = Promise<Awaited<ReturnType<T>> | null>;

export default async function AdminAnalyticsPage() {
    await requirePermissionPage('analytics.view');

    // Start the independent, authorized aggregate reads without waiting for the
    // most expensive one before displaying the workspace. The statuses promise
    // is shared by funnel and pipeline; no duplicate lead-count queries.
    const counts = safeRead(getAnalyticsFunnelCounts);
    const statuses = safeRead(leadCountsByStatus);
    const trend = safeRead(() => leadTrend(30));
    const sources = safeRead(() => leadCountsBySource(30));
    const events = safeRead(() => getEventCounts(30));
    const pageViews = safeRead(() => getEventTrend(ANALYTICS_EVENTS.pageView, 30));
    const topPages = safeRead(() => getTopPages(30, 12));

    return <>
        <AdminPageHeader
            title="Analytics"
            description="First-party analytics captured by the platform. Third-party providers (GA4, GTM, Meta) run in parallel through the analytics adapter when configured."
            icon="BarChart3"
            breadcrumbs={[{ label: 'Analytics' }]}
        />
        <Suspense fallback={<AdminContentLoading label="Loading analytics funnel" height="h-32" />}>
            <FunnelPanel countsPromise={counts} statusesPromise={statuses} pageViewsPromise={pageViews} />
        </Suspense>
        <div className="mb-4 grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
            <Suspense fallback={<AdminContentLoading label="Loading lead volume" />}>
                <TrendPanel dataPromise={trend} />
            </Suspense>
            <Suspense fallback={<AdminContentLoading label="Loading lead sources" />}>
                <SourcesPanel dataPromise={sources} />
            </Suspense>
        </div>
        <div className="mb-4 grid gap-4 lg:grid-cols-2">
            <Suspense fallback={<AdminContentLoading label="Loading tracked events" />}>
                <EventsPanel dataPromise={events} />
            </Suspense>
            <Suspense fallback={<AdminContentLoading label="Loading lead pipeline" />}>
                <PipelinePanel dataPromise={statuses} />
            </Suspense>
        </div>
        <Suspense fallback={<AdminContentLoading label="Loading top pages" />}>
            <TopPagesPanel dataPromise={topPages} />
        </Suspense>
    </>;
}

function Unavailable() {
    return <p role="status" className="rounded-xl border border-orange-200 bg-orange-50 p-3 text-sm text-orange-800">
        Data temporarily unavailable. Refresh to retry.
    </p>;
}

async function FunnelPanel({ countsPromise, statusesPromise, pageViewsPromise }: {
    countsPromise: Read<typeof getAnalyticsFunnelCounts>;
    statusesPromise: Read<typeof leadCountsByStatus>;
    pageViewsPromise: Read<typeof getEventTrend>;
}) {
    const [counts, statuses, pageViews] = await Promise.all([countsPromise, statusesPromise, pageViewsPromise]);
    const funnel = [
        { label: 'Page views (30d)', value: pageViews?.reduce((sum, row) => sum + row.count, 0), icon: 'Eye' },
        { label: 'Searches', value: counts?.searches, icon: 'Search' },
        { label: 'Predictor runs', value: counts?.predictorSessions, icon: 'Target' },
        { label: 'Leads', value: statuses ? Object.values(statuses).reduce((sum, count) => sum + count, 0) : undefined, icon: 'Megaphone' },
        { label: 'Bookings', value: counts?.bookings, icon: 'CalendarCheck' },
        { label: 'Converted', value: statuses ? (statuses.converted ?? 0) : undefined, icon: 'CheckCircle2' },
    ];
    return <ul className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        {funnel.map((step) => <li key={step.label} className="rounded-panel border border-line bg-white p-3.5 shadow-card">
            <IconTile icon={step.icon} tone="navy" size="sm" />
            <p className="mt-2 text-[18px] font-extrabold leading-none text-navy-800">
                {step.value === undefined ? '—' : step.value.toLocaleString('en-IN')}
            </p>
            <p className="mt-1 text-[10.5px] text-ink-soft">{step.label}</p>
            {step.value === undefined ? <span className="text-[10px] text-orange-800">Unavailable</span> : null}
        </li>)}
    </ul>;
}

async function TrendPanel({ dataPromise }: { dataPromise: Read<typeof leadTrend> }) {
    const trend = await dataPromise;
    return <SectionCard title="Lead volume — last 30 days" icon="TrendingUp">
        {trend === null ? <Unavailable /> : trend.length === 0 ? <EmptyState icon="TrendingUp" title="No lead data yet" className="py-8" /> : <LeadTrendChart data={trend} />}
    </SectionCard>;
}

async function SourcesPanel({ dataPromise }: { dataPromise: Read<typeof leadCountsBySource> }) {
    const sources = await dataPromise;
    return <SectionCard title="Lead sources" icon="Share2">
        {sources === null ? <Unavailable /> : sources.length === 0 ? <EmptyState icon="Share2" title="No lead data yet" className="py-8" /> : <SourceBreakdownChart data={sources} />}
    </SectionCard>;
}

async function EventsPanel({ dataPromise }: { dataPromise: Read<typeof getEventCounts> }) {
    const events = await dataPromise;
    return <SectionCard title="Tracked events — last 30 days" icon="BarChart3">
        {events === null ? <Unavailable /> : events.length === 0 ? <EmptyState
            icon="BarChart3"
            title="No events recorded yet"
            description="Events are collected as visitors search, view colleges, run predictors and submit forms."
            className="py-8"
        /> : <EventBarChart data={events.slice(0, 12)} />}
    </SectionCard>;
}

async function PipelinePanel({ dataPromise }: { dataPromise: Read<typeof leadCountsByStatus> }) {
    const statuses = await dataPromise;
    const total = statuses ? Object.values(statuses).reduce((sum, count) => sum + count, 0) : 0;
    const converted = statuses?.converted ?? 0;
    return <SectionCard title="Lead pipeline" icon="Users">
        {statuses === null ? <Unavailable /> : <>
            <ul className="divide-y divide-line text-[12.5px]">
                {(Object.keys(LEAD_STATUS_LABELS) as LeadStatus[]).map((status) => (
                    <li key={status} className="flex items-center justify-between gap-2 py-2">
                        <span className="text-ink">{LEAD_STATUS_LABELS[status]}</span>
                        <Badge tone={status === 'converted' ? 'green' : status === 'lost' ? 'red' : 'neutral'}>
                            {statuses[status] ?? 0}
                        </Badge>
                    </li>
                ))}
            </ul>
            <p className="mt-3 text-[12px] text-ink-soft">
                Conversion rate: <span className="font-bold text-ink">{total ? Number(((converted / total) * 100).toFixed(1)) : 0}%</span>
            </p>
        </>}
    </SectionCard>;
}

async function TopPagesPanel({ dataPromise }: { dataPromise: Read<typeof getTopPages> }) {
    const rows = await dataPromise;
    const topPages = rows === null ? null : publicAnalyticsPageRows(rows);
    return <SectionCard title="Top public pages — last 30 days" icon="Eye">
        {topPages === null ? <Unavailable /> : topPages.length === 0 ? <EmptyState icon="Eye" title="No public page views recorded yet" className="py-8" /> : (
            <ul className="divide-y divide-line text-[12.5px]">
                {topPages.map((page) => (
                    <li key={page._id} className="flex items-center justify-between gap-2 py-2">
                        <span className="truncate text-ink">{page._id}</span>
                        <span className="shrink-0 font-bold text-navy-700">{page.count.toLocaleString('en-IN')}</span>
                    </li>
                ))}
            </ul>
        )}
    </SectionCard>;
}
