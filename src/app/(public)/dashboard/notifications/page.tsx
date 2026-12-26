import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { SafeLink } from '@/components/shared/safe-link';
import { requireAuthPage } from '@/lib/auth/session';
import { readOwnerNotificationPage } from '@/db/repositories/owner-notification-page.repository';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { inboxHref, inboxPage, inboxView, INBOX_MAX_PAGE, INBOX_PAGE_SIZE } from '@/lib/notification-inbox-pagination';
import { formatDate } from '@/lib/utils';
import { dashboardInternalLink, dashboardWebLink } from '@/lib/dashboard-presentation';
import { MarkNotificationRead } from '@/components/dashboard/mark-notification-read';
import { IntentLink as Link } from '@/components/ui/intent-link';

const pageLink = 'inline-flex min-h-11 items-center justify-center rounded-xl border border-line px-3 py-2 text-sm font-semibold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';

export default async function NotificationsPage({ searchParams }: { searchParams?: Promise<{ view?: string | string[]; page?: string | string[] }> } = {}) {
    const actor = await requireAuthPage();
    const query = await searchParams;
    const page = inboxPage(query?.page);
    const view = inboxView(query?.view);
    const unreadOnly = view === 'unread';
    const result = await readDashboardSection(() => readOwnerNotificationPage(actor.id, page, view));
    if (result === null) return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Notifications" description="Your account inbox is temporarily unavailable. No alert counts can be confirmed right now." />
            <DashboardReadUnavailable title="Could not load notifications" description="Please retry loading this inbox view. This does not mean your account has no alerts." />
            <Link href="/dashboard/bookings" className={pageLink}>My bookings</Link>
        </div>
    );
    const visible = result.items;
    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Notifications" description={`${visible.length} ${unreadOnly ? 'unread ' : ''}${visible.length === 1 ? 'account alert' : 'account alerts'} shown on page ${page}, up to ${INBOX_PAGE_SIZE} at a time. These are recorded in-app notifications; confirm public dates and current application status with the proper issuer.`} actions={[{ label: 'Notification preferences', href: '/dashboard/profile#notification-preferences' }, { label: 'Admission calendar', href: '/admission-calendar' }]} />
            <nav aria-label="Notification inbox view" className="flex flex-wrap gap-2 rounded-xl border border-line bg-white p-3">
                <Link href={inboxHref(1, 'all')} aria-current={!unreadOnly ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold ${!unreadOnly ? 'bg-navy-700 text-white' : 'border border-line text-navy-700'}`}>All alerts</Link>
                <Link href={inboxHref(1, 'unread')} aria-current={unreadOnly ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold ${unreadOnly ? 'bg-navy-700 text-white' : 'border border-line text-navy-700'}`}>Unread alerts</Link>
                <p className="w-full text-xs text-ink-soft">Counts describe this page, not your account total or email/SMS delivery. Pages can shift as alerts arrive or are marked as read.</p>
            </nav>
            {visible.length === 0 ? (
                <DashboardEmpty icon="BellRing" title={page > 1 ? 'No alerts on this page' : unreadOnly ? 'No unread in-app alerts' : 'No notifications yet'} description={page > 1 ? 'Your inbox may have changed. Return to the first page or go back one page.' : unreadOnly ? 'There are no unread delivered in-app alerts recorded for your account.' : 'Account notifications will appear here when they are sent. You can still check your bookings and source-linked public dates.'} actions={page > 1 ? [{ label: 'First page', href: inboxHref(1, view) }] : unreadOnly ? [{ label: 'View all alerts', href: inboxHref(1, 'all') }] : [{ label: 'My bookings', href: '/dashboard/bookings' }, { label: 'Check dates', href: '/admission-calendar' }]} />
            ) : (
                <SectionCard title={unreadOnly ? 'Unread alerts on this page' : 'Alerts on this page'} icon="BellRing">
                    <ul className="space-y-2">
                        {visible.map(notification => {
                            const path = dashboardInternalLink(notification.actionUrl);
                            const source = path ? null : dashboardWebLink(notification.actionUrl);
                            return (
                                <li key={String(notification._id)} className={`min-w-0 rounded-2xl border p-3.5 ${notification.readAt ? "border-line bg-white" : "border-navy-100 bg-navy-50/30"}`}>
                                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                            <h3 className="break-words text-sm font-bold text-navy-900">{notification.title}</h3>
                                            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft">{notification.body}</p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {!notification.readAt ? <Badge tone="orange">Unread</Badge> : null}
                                            <span className="text-xs text-ink-soft">{formatDate(notification.createdAt)}</span>
                                        </div>
                                    </div>
                                    <div className="mt-2 flex flex-wrap items-start gap-2">
                                    {path ? <Link href={path} className="inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-3 text-xs font-bold text-navy-700 hover:bg-navy-100">Open related page →</Link> : <SafeLink href={source} className="min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50">Open linked source</SafeLink>}
                                    {!notification.readAt && <MarkNotificationRead id={String(notification._id)} title={notification.title} />}
                                    </div>
                                </li>
                            );
                        })}
                    </ul>
                </SectionCard>
            )}
            {(visible.length > 0 || page > 1) && <nav aria-label="Notification inbox pages" className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-white p-3">
                {page > 1 ? <Link href={inboxHref(page - 1, view)} className={pageLink}>Newer page</Link> : <span className="text-xs text-ink-soft">First page</span>}
                <span aria-current="page" className="text-sm font-semibold text-ink">Page {page}</span>
                {result.hasNext && page < INBOX_MAX_PAGE ? <Link href={inboxHref(page + 1, view)} className={pageLink}>Older page</Link> : <span className="text-xs text-ink-soft">{result.hasNext ? 'Page limit reached; older alerts may exist' : 'End of results'}</span>}
                {page > 2 && visible.length > 0 && <Link href={inboxHref(1, view)} className={pageLink}>First page</Link>}
            </nav>}
        </div>
    );
}
