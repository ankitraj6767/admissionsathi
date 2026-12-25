import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { SafeLink } from '@/components/shared/safe-link';
import { requireAuthPage } from '@/lib/auth/session';
import { listUserNotifications } from '@/services/notification.service';
import { toPlain } from '@/db/repositories/base.repository';
import { formatDate } from '@/lib/utils';
import { dashboardInternalLink, dashboardWebLink } from '@/lib/dashboard-presentation';
import { IntentLink as Link } from '@/components/ui/intent-link';

export default async function NotificationsPage() {
    const actor = await requireAuthPage();
    const notifications = toPlain(await listUserNotifications(actor.id, 40));

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="Notifications" description={`${notifications.length} recent account ${notifications.length === 1 ? 'alert' : 'alerts'} shown, up to 40. These are recorded in-app notifications; confirm public dates and current application status with the proper issuer.`} actions={[{ label: 'Notification preferences', href: '/dashboard/profile' }, { label: 'Admission calendar', href: '/admission-calendar' }]} />
            {notifications.length === 0 ? (
                <DashboardEmpty icon="BellRing" title="No notifications yet" description="Account notifications will appear here when they are sent. You can still check your bookings and source-linked public dates." actions={[{ label: 'My bookings', href: '/dashboard/bookings' }, { label: 'Check dates', href: '/admission-calendar' }]} />
            ) : (
                <SectionCard title="Recent alerts" icon="BellRing">
                    <ul className="space-y-2">
                        {notifications.map(notification => {
                            const path = dashboardInternalLink(notification.actionUrl);
                            const source = path ? null : dashboardWebLink(notification.actionUrl);
                            return (
                                <li key={String(notification._id)} className="min-w-0 rounded-2xl border border-line bg-white p-3.5">
                                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                            <p className="break-words text-sm font-bold text-navy-900">{notification.title}</p>
                                            <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-ink-soft">{notification.body}</p>
                                        </div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            {!notification.readAt ? <Badge tone="orange">Unread</Badge> : null}
                                            <span className="text-xs text-ink-soft">{formatDate(notification.createdAt)}</span>
                                        </div>
                                    </div>
                                    {path ? <Link href={path} className="mt-2 inline-flex min-h-11 items-center rounded-xl bg-navy-50 px-3 text-xs font-bold text-navy-700 hover:bg-navy-100">Open related page →</Link> : <SafeLink href={source} className="mt-2 min-h-11 rounded-xl border border-line px-3 text-xs font-bold text-navy-700 hover:bg-navy-50">Open linked source</SafeLink>}
                                </li>
                            );
                        })}
                    </ul>
                </SectionCard>
            )}
        </div>
    );
}
