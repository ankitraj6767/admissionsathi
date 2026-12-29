import { publicAnalyticsPageRows } from '@/lib/search-privacy';
import { Suspense } from 'react';
import NextLink from 'next/link';
import { AdminContentLoading } from '@/components/admin/admin-content-loading';
import { AdminRouteLink } from '@/components/admin/admin-route-link';
import { adminWorkspaceShortcuts, visibleAdminNavigation } from '@/lib/admin/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge, IconTile } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { EventBarChart, LeadTrendChart, SourceBreakdownChart } from '@/components/admin/dashboard-charts-lazy';
import { requireStaffPage } from '@/lib/auth/session';
import { can, type SessionActor } from '@/lib/auth/rbac';
import { loadOperationsDashboardPanels } from '@/services/admin/operations-dashboard.service';
import { formatDate, formatRelativeTime } from '@/lib/utils';

export const dynamic = 'force-dynamic';

const number = (value: number) => value.toLocaleString('en-IN');

type Metric = {
    label: string;
    value: number | null | undefined;
    icon: string;
    href: string;
    tone: string;
    detail: string;
};

function ReadUnavailable() {
    return (
        <p role="status" className="rounded-xl border border-orange-200 bg-orange-50 px-3 py-3 text-sm text-orange-700">
            Data is temporarily unavailable. Refresh to retry.
        </p>
    );
}

function QuietState({ children }: { children: string }) {
    return <p className="py-8 text-center text-sm text-ink-soft">{children}</p>;
}

function MetricCard({ metric }: { metric: Metric }) {
    return (
        <li className="min-w-0">
            <Link href={metric.href}
                className="group flex h-full min-w-0 flex-col gap-3 rounded-2xl border border-line bg-white p-3 shadow-card transition-colors hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600 sm:p-4">
                <span className="flex items-center gap-2">
                    <IconTile icon={metric.icon} tone={metric.tone} size="sm" className="shrink-0" />
                    <span className="min-w-0 flex-1 text-xs font-semibold leading-tight text-ink sm:text-sm">{metric.label}</span>
                    <Icon name="ChevronRight" className="h-4 w-4 shrink-0 text-ink-soft group-hover:text-navy-700" />
                </span>
                <span>
                    <span className="block break-words text-2xl font-extrabold leading-none tabular-nums text-navy-800 sm:text-3xl">
                        {metric.value == null ? '—' : number(metric.value)}
                    </span>
                    <span className="mt-2 block text-xs leading-relaxed text-ink-soft">
                        {metric.value == null ? 'Temporarily unavailable' : metric.detail}
                    </span>
                </span>
            </Link>
        </li>
    );
}

/** Available before the database-backed panels finish; every fixed module
 * comes from the same permission-filtered navigation as the sidebar. */
function WorkspaceLaunchpad({ actor }: { actor: SessionActor }) {
    const shortcuts = adminWorkspaceShortcuts(visibleAdminNavigation(actor.permissions));
    if (!shortcuts.length) return null;
    return (
        <nav aria-label="Workspace shortcuts" className="rounded-2xl border border-line bg-white p-3 shadow-card sm:p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-1">
                <h2 className="font-display text-sm font-extrabold text-navy-800 sm:text-base">Start working</h2>
                <p className="text-xs text-ink-soft">Your accessible modules</p>
            </div>
            <ul className="grid gap-2 min-[380px]:grid-cols-2 xl:grid-cols-4">
                {shortcuts.map(item => (
                    <li key={item.href} className="min-w-0">
                        <AdminRouteLink href={item.href} className="group flex min-h-14 min-w-0 items-center gap-2 rounded-xl border border-line bg-page/50 px-3 py-2 hover:border-navy-300 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                            <IconTile icon={item.icon} tone="navy" size="sm" className="shrink-0" />
                            <span className="min-w-0 flex-1">
                                <span className="block break-words text-sm font-bold leading-tight text-navy-800">{item.label}</span>
                                <span className="mt-0.5 block text-[11px] leading-tight text-ink-soft">{item.group}</span>
                            </span>
                            <Icon name="ChevronRight" className="h-3.5 w-3.5 shrink-0 text-ink-soft group-hover:text-navy-700" />
                        </AdminRouteLink>
                    </li>
                ))}
            </ul>
        </nav>
    );
}

type DashboardPanels = ReturnType<typeof loadOperationsDashboardPanels>;

export default async function AdminDashboardPage() {
    const actor = await requireStaffPage();
    const hasAnalytics = can(actor, 'analytics.view');
    const hasLeadAccess = can(actor, 'lead.read');
    const hasContent = can(actor, 'college.read') || can(actor, 'article.read') || can(actor, 'exam.read');
    const hasActionInbox = (['lead.read', 'review.moderate', 'article.read', 'counselling.read', 'analytics.view'] as const)
        .some(permission => can(actor, permission));
    const hasOverview = (['users.read', 'college.read', 'course.read', 'exam.read', 'lead.read', 'counselling.read', 'predictor.read', 'analytics.view'] as const)
        .some(permission => can(actor, permission));
    const panels = loadOperationsDashboardPanels(actor);

    return (
        <div className="mx-auto max-w-[1500px] space-y-5">
            <header className="relative isolate overflow-hidden rounded-2xl bg-navy-800 p-4 text-white shadow-card sm:p-6">
                <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 -z-10 h-64 w-64 rounded-full border-[32px] border-white/5 sm:h-80 sm:w-80" />
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0">
                        <p className="mb-2 flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-white/80">
                            <Icon name="LayoutDashboard" className="h-4 w-4" /> AdmissionSathi operations
                        </p>
                        <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">Command centre</h1>
                        <p className="mt-2 max-w-2xl break-words text-sm leading-relaxed text-white/80 [overflow-wrap:anywhere]">
                            Welcome, {actor.name}. Manage enquiries, review content and keep your catalogue trustworthy.
                        </p>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                            {actor.roles.map((role) => (
                                <span key={role} className="max-w-full break-words rounded-md border border-white/20 px-2.5 py-1 text-xs capitalize text-white/90">
                                    {role.replace(/_/g, ' ')}
                                </span>
                            ))}
                        </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                        {hasAnalytics ? (
                            <Link href="/admin/analytics" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-white px-4 text-sm font-bold text-navy-800 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                                <Icon name="BarChart3" /> Analytics
                            </Link>
                        ) : null}
                        <NextLink href="/" prefetch={false} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/30 px-4 text-sm font-bold text-white hover:bg-white/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white">
                            View website <Icon name="ExternalLink" />
                        </NextLink>
                    </div>
                </div>
            </header>

            <WorkspaceLaunchpad actor={actor} />
            {hasActionInbox ? <Suspense fallback={<AdminContentLoading label="Loading action inbox" height="h-40" />}>
                <ActionInboxPanel dataPromise={panels.actionInbox} />
            </Suspense> : null}
            {hasOverview ? <Suspense fallback={<AdminContentLoading label="Loading platform overview" height="h-44" />}>
                <OverviewPanel dataPromise={panels.overview} />
            </Suspense> : null}
            {hasLeadAccess ? <Suspense fallback={<AdminContentLoading label="Loading student enquiry pipeline" />}>
                <CrmPanel dataPromise={panels.crm} />
            </Suspense> : null}
            {hasContent ? <Suspense fallback={<AdminContentLoading label="Loading content and calendar" />}>
                <ContentPanel dataPromise={panels.content} actor={actor} />
            </Suspense> : null}
            {hasAnalytics ? <Suspense fallback={<AdminContentLoading label="Loading discovery performance" />}>
                <AnalyticsPanel dataPromise={panels.analytics} />
            </Suspense> : null}
            {!hasOverview && !hasActionInbox ? (
                <SectionCard title="Your workspace" icon="Shield" description="Modules available to your role are shown in the admin navigation.">
                    <p className="text-sm text-ink-soft">You have no access to dashboard metrics. Ask an administrator if you need additional module permissions.</p>
                </SectionCard>
            ) : null}
        </div>
    );
}

async function OverviewPanel({ dataPromise }: { dataPromise: DashboardPanels['overview'] }) {
    const data = await dataPromise;
    const metrics: Metric[] = [
        { label: 'Users', value: data.users, icon: 'Users', href: '/admin/users', tone: 'navy', detail: 'Registered accounts' },
        { label: 'College records', value: data.collegeHealth === null ? null : data.collegeHealth?.total, icon: 'Building2', href: '/admin/colleges', tone: 'blue', detail: 'Published records · not a verification claim' },
        { label: 'Courses', value: data.courses, icon: 'GraduationCap', href: '/admin/courses', tone: 'teal', detail: 'Published courses' },
        { label: 'Exams', value: data.exams, icon: 'FileText', href: '/admin/exams', tone: 'purple', detail: 'Published exams' },
        { label: 'New leads', value: data.leadMetrics === null ? null : data.leadMetrics?.newLeads, icon: 'Megaphone', href: '/admin/leads', tone: 'orange', detail: 'Awaiting lead follow-up' },
        { label: 'Bookings', value: data.bookings === null ? null : data.bookings?.total, icon: 'CalendarCheck', href: '/admin/counselling', tone: 'green', detail: 'Recorded requests and sessions' },
        { label: 'Predictor runs', value: data.predictors, icon: 'Target', href: '/admin/predictors', tone: 'pink', detail: 'Recorded predictor sessions' },
        { label: 'Searches', value: data.searches === null ? null : data.searches?.total, icon: 'Search', href: '/admin/search', tone: 'navy', detail: 'Recorded search queries' },
    ].filter((metric) => metric.value !== undefined);

    const coverage = data.collegeHealth;
    return <>
            {metrics.length > 0 ? (
                <section aria-labelledby="operations-overview">
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                        <h2 id="operations-overview" className="font-display text-lg font-extrabold text-navy-800">Platform overview</h2>
                        <span className="text-xs text-ink-soft">Permission-scoped · counts refreshed approximately every minute</span>
                    </div>
                    <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 xl:grid-cols-4">
                        {metrics.map((metric) => <MetricCard key={metric.label} metric={metric} />)}
                    </ul>
                </section>
            ) : null}

                {coverage !== undefined ? (
                    <SectionCard
                        title="Catalogue trust"
                        icon="ShieldCheck"
                        description="Indicators from published college records. Flags may overlap."
                        actions={<Link href="/admin/catalogue-quality" className="link-more shrink-0">Review quality →</Link>}
                    >
                        {coverage === null ? <ReadUnavailable /> : (
                            <>
                                <dl className="grid gap-3 sm:grid-cols-3">
                                    {[
                                        { label: 'Sample-marked', value: coverage.demo, detail: 'Explicit demo notice' },
                                        { label: 'Not marked verified', value: coverage.unverified, detail: 'Verification flag absent or false' },
                                        { label: 'Missing source note', value: coverage.missingSource, detail: 'No provenance note recorded' },
                                    ].map((row) => (
                                        <div key={row.label} className="rounded-xl border border-line bg-page p-3">
                                            <dt className="text-xs font-semibold text-ink-soft">{row.label}</dt>
                                            <dd className="mt-2"><span className="block text-2xl font-extrabold tabular-nums text-navy-800">{number(row.value)}</span><span className="mt-1 block text-[11px] leading-relaxed text-ink-soft">{row.detail}</span></dd>
                                        </div>
                                    ))}
                                </dl>
                                <div className="mt-4 rounded-xl border border-orange-100 bg-orange-50 p-3 text-xs leading-relaxed text-orange-700">
                                    <p className="flex items-start gap-2 font-semibold">
                                        <Icon name="Info" className="mt-0.5" />
                                        A verification flag or a source note does not prove a college, fee, ranking or cutoff is accurate.
                                    </p>
                                    <p className="mt-2">Check official institutions, regulators and the relevant admission cycle before publishing. Do not replace unknown values with estimates.</p>
                                </div>
                            </>
                        )}
                    </SectionCard>
                ) : null}

    </>;
}

async function ActionInboxPanel({ dataPromise }: { dataPromise: DashboardPanels['actionInbox'] }) {
    const data = await dataPromise;
    const tasks = [
        { label: 'New enquiries', detail: 'Review new student leads', count: data.newLeads, icon: 'Users', href: '/admin/leads?status=new' },
        { label: 'Reviews to moderate', detail: 'Review student feedback', count: data.reviewsPending, icon: 'Star', href: '/admin/reviews?status=pending' },
        { label: 'Draft / in-review articles', detail: 'Review content before publishing', count: data.articleDrafts, icon: 'FileText', href: '/admin/articles' },
        { label: 'Upcoming requests & sessions', detail: 'Review requested or scheduled counselling', count: data.bookings === null ? null : data.bookings?.upcoming, icon: 'CalendarDays', href: '/admin/counselling' },
        { label: 'Zero-result searches', detail: 'Identify catalogue coverage gaps', count: data.searches === null ? null : data.searches?.zeroResults, icon: 'Search', href: '/admin/search' },
    ].filter(task => task.count !== undefined);
    if (!tasks.length) return null;
    return (
        <section aria-labelledby="operations-action-inbox" className="rounded-2xl border border-line bg-white p-3 shadow-card sm:p-4">
            <div className="mb-3">
                <h2 id="operations-action-inbox" className="font-display text-lg font-extrabold text-navy-800">Action inbox</h2>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">Review and follow-up queues for the modules you can access.</p>
            </div>
            <ul className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {tasks.map(task => (
                    <li key={task.label} className="min-w-0">
                        <Link href={task.href} className="group flex min-h-16 min-w-0 items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 hover:border-navy-300 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600">
                            <IconTile icon={task.icon} tone="navy" size="sm" className="shrink-0" />
                            <span className="min-w-0 flex-1">
                                <span className="block break-words text-sm font-bold text-ink">{task.label}</span>
                                <span className="mt-0.5 block text-xs leading-tight text-ink-soft">{task.detail}</span>
                            </span>
                            <span className="shrink-0 text-right">
                                <span className={task.count == null ? 'font-bold text-ink-soft' : task.count > 0 ? 'font-extrabold tabular-nums text-orange-700' : 'font-bold tabular-nums text-ink'}>
                                    {task.count == null ? '—' : number(task.count)}
                                </span>
                                {task.count == null ? <span className="block text-[10px] text-ink-soft">Unavailable</span> : null}
                            </span>
                            <Icon name="ChevronRight" className="h-3.5 w-3.5 shrink-0 text-ink-soft group-hover:text-navy-700" />
                        </Link>
                    </li>
                ))}
            </ul>
        </section>
    );
}

async function CrmPanel({ dataPromise }: { dataPromise: DashboardPanels['crm'] }) {
    const data = await dataPromise;
    return (
                <section aria-labelledby="operations-crm" className="space-y-3">
                    <h2 id="operations-crm" className="font-display text-lg font-extrabold text-navy-800">Student enquiry pipeline</h2>
                    <div className="grid gap-4 xl:grid-cols-[minmax(0,1.35fr)_minmax(0,1fr)]">
                        <SectionCard
                            title="Lead activity · last 14 days"
                            icon="TrendingUp"
                            description={data.leadMetrics ? `${number(data.leadMetrics.last7Days)} leads in the last 7 days · ${data.leadMetrics.conversionRate.toFixed(1)}% lifetime conversion` : undefined}
                        >
                            {data.trend == null ? <ReadUnavailable /> : data.trend.length === 0 ? <QuietState>No lead activity recorded in this period.</QuietState> : <LeadTrendChart data={data.trend} />}
                        </SectionCard>
                        <SectionCard title="Lead sources · last 30 days" icon="Share2">
                            {data.sources == null ? <ReadUnavailable /> : data.sources.length === 0 ? <QuietState>No lead sources recorded in this period.</QuietState> : <SourceBreakdownChart data={data.sources} />}
                        </SectionCard>
                    </div>
                    <SectionCard title="Recent enquiries" icon="Users" description="Contact details are available only in the lead record." actions={<Link href="/admin/leads" className="link-more shrink-0">Open CRM →</Link>}>
                        {data.recentLeads == null ? <ReadUnavailable /> : data.recentLeads.length === 0 ? <QuietState>No enquiries recorded yet.</QuietState> : (
                            <ul className="divide-y divide-line">
                                {data.recentLeads.map((lead) => (
                                    <li key={lead.id} className="flex items-center justify-between gap-3 py-3">
                                        <div className="min-w-0">
                                            <Link href={`/admin/leads/${lead.id}`} className="block truncate py-1 text-sm font-bold text-ink hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-600">{lead.name}</Link>
                                            <p className="text-xs text-ink-soft">{lead.source.replace(/_/g, ' ')} · {formatRelativeTime(lead.createdAt)}</p>
                                        </div>
                                        <Badge tone={lead.status === 'new' ? 'orange' : lead.status === 'converted' ? 'green' : 'neutral'}>{lead.status.replace(/_/g, ' ')}</Badge>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </SectionCard>
                </section>
    );
}

async function ContentPanel({ dataPromise, actor }: { dataPromise: DashboardPanels['content']; actor: SessionActor }) {
    const data = await dataPromise;
    const recentContent = [
        ...(data.recentColleges ?? []).map((record) => ({
            id: String(record._id),
            label: record.name,
            status: record.status,
            href: `/admin/colleges/${String(record._id)}`,
            type: 'College',
            updatedAt: new Date(record.updatedAt).toISOString(),
        })),
        ...(data.recentArticles ?? []).map((record) => ({
            id: String(record._id),
            label: record.title,
            status: record.status,
            href: `/admin/articles/${String(record._id)}`,
            type: 'Article',
            updatedAt: new Date(record.updatedAt).toISOString(),
        })),
    ].sort((a, b) => Date.parse(b.updatedAt) - Date.parse(a.updatedAt)).slice(0, 7);

    const hasRecentContentAccess = data.recentColleges !== undefined || data.recentArticles !== undefined;
    return (
                <section aria-labelledby="operations-content" className="space-y-3">
                    <h2 id="operations-content" className="font-display text-lg font-extrabold text-navy-800">Content & calendar</h2>
                    <div className="grid gap-4 xl:grid-cols-2">
                        {hasRecentContentAccess ? (
                            <SectionCard title="Recently updated content" icon="Pencil" description="Latest edits from catalogues you can access.">
                                {data.recentColleges === null || data.recentArticles === null ? <ReadUnavailable /> : null}
                                {recentContent.length === 0 ? (
                                    data.recentColleges === null || data.recentArticles === null ? null : <QuietState>No recent content updates.</QuietState>
                                ) : (
                                    <ul className="divide-y divide-line">
                                        {recentContent.map((item) => (
                                            <li key={item.href} className="flex items-center justify-between gap-3 py-3">
                                                <div className="min-w-0">
                                                    <Link href={item.href} className="block truncate text-sm font-semibold text-ink hover:text-navy-700 focus-visible:outline-2 focus-visible:outline-navy-600">{item.label}</Link>
                                                    <p className="mt-1 text-xs text-ink-soft">{item.type} · {formatRelativeTime(item.updatedAt)}</p>
                                                </div>
                                                <Badge tone="neutral">{item.status.replace(/_/g, ' ')}</Badge>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </SectionCard>
                        ) : null}
                        {data.examDates !== undefined ? (
                            <SectionCard
                                title="Upcoming exam dates"
                                icon="CalendarDays"
                                description="Scheduled dates in the catalogue. Verify against official notices."
                                actions={can(actor, 'exam.manage') ? <Link href="/admin/exam-dates" className="link-more shrink-0">Manage dates →</Link> : undefined}
                            >
                                {data.examDates === null ? <ReadUnavailable /> : data.examDates.length === 0 ? <QuietState>No upcoming dates recorded.</QuietState> : (
                                    <ul className="divide-y divide-line">
                                        {data.examDates.map((date) => (
                                            <li key={String(date._id)} className="flex items-center justify-between gap-3 py-3">
                                                <div className="min-w-0">
                                                    <p className="text-sm font-semibold text-ink">{date.event}</p>
                                                    <p className="mt-1 text-xs text-ink-soft">{date.examShortName}</p>
                                                </div>
                                                <span className="shrink-0 text-xs font-semibold tabular-nums text-navy-700">{formatDate(date.startDate)}</span>
                                            </li>
                                        ))}
                                    </ul>
                                )}
                            </SectionCard>
                        ) : null}
                    </div>
                </section>
    );
}

async function AnalyticsPanel({ dataPromise }: { dataPromise: DashboardPanels['analytics'] }) {
    const data = await dataPromise;
    const topPages = data.topPages == null ? null : publicAnalyticsPageRows(data.topPages);
    return (
                <section aria-labelledby="operations-analytics" className="space-y-3">
                    <h2 id="operations-analytics" className="font-display text-lg font-extrabold text-navy-800">Discovery performance</h2>
                    <div className="grid gap-4 xl:grid-cols-2">
                        <SectionCard title="Tracked events · last 30 days" icon="BarChart3">
                            {data.events == null ? <ReadUnavailable /> : data.events.length === 0 ? <QuietState>No analytics events recorded yet.</QuietState> : <EventBarChart data={data.events.slice(0, 10)} />}
                        </SectionCard>
                        <SectionCard title="Top public pages · last 30 days" icon="Eye">
                            {topPages === null ? <ReadUnavailable /> : topPages.length === 0 ? <QuietState>No public page views recorded yet.</QuietState> : (
                                <ul className="divide-y divide-line text-sm">
                                    {topPages.map((page) => (
                                        <li key={page._id} className="flex items-center justify-between gap-3 py-3">
                                            <span className="min-w-0 break-all text-ink">{page._id}</span>
                                            <span className="shrink-0 font-bold tabular-nums text-navy-700">{number(page.count)}</span>
                                        </li>
                                    ))}
                                </ul>
                            )}
                        </SectionCard>
                    </div>
                </section>
    );
}
