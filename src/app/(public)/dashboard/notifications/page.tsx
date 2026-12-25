import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { SafeLink } from '@/components/shared/safe-link';
import { requireAuthPage } from '@/lib/auth/session';
import { listUserNotifications } from '@/services/notification.service';
import { toPlain } from '@/db/repositories/base.repository';
import { formatDate } from '@/lib/utils';
import { dashboardInternalLink, dashboardWebLink } from '@/lib/dashboard-presentation';
import { UncacheableRead, withHealthyReads } from '@/lib/db-read-context';
import { MarkNotificationRead } from '@/components/dashboard/mark-notification-read';
import { IntentLink as Link } from '@/components/ui/intent-link';

export default async function NotificationsPage({ searchParams }: { searchParams?: Promise<{ view?: string | string[] }> } = {}) {
    const actor = await requireAuthPage();
    const [rows, query] = await Promise.all([
        withHealthyReads(() => listUserNotifications(actor.id, 40)).catch(error => {
            if (error instanceof UncacheableRead) return null;
            throw error;
        }),
        searchParams,
    ]);
    if (rows === null) return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Notifications" description="Your account inbox is temporarily unavailable. No alert counts can be confirmed right now." />
            <div role="status">
                <DashboardEmpty icon="BellRing" title="Could not load notifications" description="Please try again shortly. This does not mean your account has no alerts." actions={[{ label: 'Retry inbox', href: '/dashboard/notifications' }, { label: 'My bookings', href: '/dashboard/bookings' }]} />
            </div>
        </div>
    );
    const notifications = toPlain(rows);
    const unread = notifications.filter((notification) => !notification.readAt);
    const unreadOnly = query?.view === 'unread';
    const visible = unreadOnly ? unread : notifications;

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Notifications" description={`${notifications.length} recent account ${notifications.length === 1 ? 'alert' : 'alerts'} shown, up to 40. These are recorded in-app notifications; confirm public dates and current application status with the proper issuer.`} actions={[{ label: 'Notification preferences', href: '/dashboard/profile#notification-preferences' }, { label: 'Admission calendar', href: '/admission-calendar' }]} />
            {notifications.length > 0 && <nav aria-label="Notification inbox view" className="flex flex-wrap gap-2 rounded-xl border border-line bg-white p-3">
                <Link href="/dashboard/notifications" aria-current={!unreadOnly ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold ${!unreadOnly ? 'bg-navy-700 text-white' : 'border border-line text-navy-700'}`}>All ({notifications.length})</Link>
                <Link href="/dashboard/notifications?view=unread" aria-current={unreadOnly ? 'page' : undefined} className={`inline-flex min-h-11 items-center rounded-xl px-3 text-sm font-bold ${unreadOnly ? 'bg-navy-700 text-white' : 'border border-line text-navy-700'}`}>Unread ({unread.length})</Link>
                <p className="w-full text-xs text-ink-soft">Counts cover the latest 40 delivered in-app alerts, not email or SMS delivery.</p>
            </nav>}
            {notifications.length === 0 ? (
                <DashboardEmpty icon="BellRing" title="No notifications yet" description="Account notifications will appear here when they are sent. You can still check your bookings and source-linked public dates." actions={[{ label: 'My bookings', href: '/dashboard/bookings' }, { label: 'Check dates', href: '/admission-calendar' }]} />
            ) : visible.length === 0 ? (
                <DashboardEmpty icon="BellRing" title="No unread alerts in this view" description="You have read the recent alerts shown here." actions={[{ label: 'View all recent alerts', href: '/dashboard/notifications' }]} />
            ) : (
                <SectionCard title={unreadOnly ? 'Unread alerts' : 'Recent alerts'} icon="BellRing">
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
        </div>
    );
}
