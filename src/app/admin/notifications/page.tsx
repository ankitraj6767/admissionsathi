import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge, EmptyState } from '@/components/ui/primitives';
import { getNotificationQueue } from '@/services/notification.service';
import { requirePermissionPage } from '@/lib/auth/session';
import { formatRelativeTime } from '@/lib/utils';
import { Pagination } from '@/components/shared/pagination';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = { title: 'Notification queue' };

export default async function AdminNotificationsPage({
    searchParams,
}: {
    searchParams: Promise<{ state?: string; channel?: string; page?: string }>;
}) {
    await requirePermissionPage('notification.manage');
    const params = await searchParams;

    const { result, counts } = await getNotificationQueue(params);

    return (
        <>
            <AdminPageHeader
                title="Notification queue"
                description="Queued, accepted, cancelled and failed notices. A queued reservation is not an email delivery confirmation."
                icon="BellRing"
                breadcrumbs={[{ label: 'Notifications' }]}
                actions={
                    <Link
                        href="/admin/email-templates"
                        className="inline-flex h-10 items-center rounded-[10px] border border-line px-4 text-[13px] font-bold text-ink"
                    >
                        Manage templates
                    </Link>
                }
            />

            <div className="mb-3 flex flex-wrap gap-1.5">
                <Link href="/admin/notifications">
                    <Badge tone={!params.state ? 'solidNavy' : 'neutral'} size="lg">
                        All {result.total}
                    </Badge>
                </Link>
                {counts.map((row) => (
                    <Link key={row._id} href={`/admin/notifications?state=${row._id}`}>
                        <Badge
                            tone={
                                params.state === row._id
                                    ? 'solidNavy'
                                    : row._id === 'sent'
                                        ? 'green'
                                        : row._id === 'failed'
                                            ? 'red'
                                            : 'amber'
                            }
                            size="lg"
                        >
                            {row._id} {row.count}
                        </Badge>
                    </Link>
                ))}
            </div>

            <SectionCard title="Queue" icon="Send">
                {result.items.length === 0 ? (
                    <EmptyState
                        icon="BellRing"
                        title="Queue is empty"
                        description="Notifications appear here when leads, bookings and reminders are created."
                    />
                ) : (
                    <ul className="divide-y divide-line">
                        {result.items.map((notification) => (
                            <li key={String(notification._id)} className="py-2.5">
                                <div className="flex flex-wrap items-center gap-2">
                                    <Badge
                                        tone={
                                            notification.state === 'sent'
                                                ? 'green'
                                                : notification.state === 'failed'
                                                    ? 'red'
                                                    : 'amber'
                                        }
                                    >
                                        {notification.state}
                                    </Badge>
                                    <Badge tone="neutral">{notification.channel}</Badge>
                                    <span className="font-mono text-[11px] text-navy-700">{notification.event}</span>
                                    <span className="ml-auto text-[11px] text-ink-soft">
                                        attempts {notification.attempts} • {formatRelativeTime(notification.createdAt)}
                                    </span>
                                </div>
                                <p className="mt-1 text-[12.5px] font-bold text-ink">{notification.title}</p>
                                <p className="text-[12px] text-ink-soft">{notification.body}</p>
                                {notification.state === 'sent' ? (
                                    <p className="mt-1 text-[11px] text-ink-soft">
                                        {notification.channel === 'in_app' ? 'Published to account inbox' : notification.providerReceiptId ? 'Provider acceptance recorded (not recipient receipt)' : 'Sent state recorded; no provider acceptance reference on this record'}
                                        {notification.sentAt ? ' · ' + formatRelativeTime(notification.sentAt) : ''}
                                    </p>
                                ) : null}
                                {notification.lastError ? (
                                    <p className="mt-1 text-[11px] font-semibold text-red-alert">{notification.lastError}</p>
                                ) : null}
                            </li>
                        ))}
                    </ul>
                )}

                <Pagination
                    className="mt-4"
                    basePath="/admin/notifications"
                    params={params as Record<string, string | undefined>}
                    page={result.page}
                    totalPages={result.totalPages}
                    total={result.total}
                    pageSize={result.pageSize}
                />
            </SectionCard>

            <SectionCard className="mt-4" title="Background worker" icon="Cog">
                <p className="text-[12.5px] text-ink-soft">
                    The worker endpoint is <code className="font-mono text-[11.5px]">POST /api/cron/notifications</code>{' '}
                    protected by the <code className="font-mono text-[11.5px]">CRON_SECRET</code> bearer token. Eligible new booking confirmations attempt a targeted background dispatch after the reservation commits. The configured Vercel fallback cron is once daily (02:00 UTC / 07:30 IST). Confirmation and reminder processing may still be delayed; a past or revised appointment notice is not sent. Eligible reminders become due 24 hours before the session. Ambiguous appointment provider attempts require manual review rather than automatic repeated email.
                </p>
            </SectionCard>
        </>
    );
}
