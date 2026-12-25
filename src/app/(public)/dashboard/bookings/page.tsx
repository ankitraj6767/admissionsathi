import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { BookingActions } from '@/components/dashboard/booking-actions';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { requireAuthPage } from '@/lib/auth/session';
import { getBookingsForUser } from '@/services/counselling.service';
import { safeRecordedMeetingLink } from '@/lib/counselling/meeting-link';
import { bookingDateLabel, bookingStatus, groupDashboardBookings, isUpcomingBooking } from '@/lib/dashboard-presentation';

export default async function BookingsPage() {
    const actor = await requireAuthPage();
    const bookings = await getBookingsForUser(actor.id);
    // The authenticated dashboard is request-dynamic; take one server-time snapshot.
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();
    const { upcoming, unscheduled, history } = groupDashboardBookings(bookings, now);
    const groups = [
        { key: 'upcoming', title: 'Upcoming requests and sessions', rows: upcoming, icon: 'CalendarCheck', description: 'Nearest recorded times first, in IST. Requested times are preferences, not confirmed appointments.' },
        { key: 'unscheduled', title: 'Active bookings without a recorded time', rows: unscheduled, icon: 'Clock', description: 'An active booking without a recorded time does not tell you when a session will occur. Check confirmation details.' },
        { key: 'history', title: 'Past and other bookings', rows: history, icon: 'History', description: 'Review the actual status and previous session details.' },
    ];

    return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="My counselling bookings" description={`${bookings.length} recent ${bookings.length === 1 ? 'booking' : 'bookings'} shown, up to 50. Check the actual status, scheduled time and reference of your sessions.`} actions={[{ label: 'Book free counselling', href: '/book-counselling' }, { label: 'Admission planner', href: '/admission-planner' }]} />
            {bookings.length === 0 ? (
                <DashboardEmpty icon="CalendarCheck" title="No counselling sessions yet" description="Request free guidance on college choices, admission steps or career decisions. A booking status and reference will appear here once a request is recorded." actions={[{ label: 'Book free counselling', href: '/book-counselling' }, { label: 'Explore career guidance', href: '/career-counselling' }]} />
            ) : groups.filter(group => group.rows.length > 0).map(group => (
                <SectionCard key={group.key} title={group.title} icon={group.icon} description={group.description}>
                    <ul className="space-y-3">
                        {group.rows.map((booking) => {
                            const status = bookingStatus(booking.status);
                            const active = isUpcomingBooking(booking, now);
                            const meetingUrl = safeRecordedMeetingLink(booking.status, booking.meetingLink);
                            return (
                                <li key={String(booking._id)} className="min-w-0 rounded-2xl border border-line bg-white p-3.5 sm:p-4">
                                    <div className="flex min-w-0 flex-wrap items-start justify-between gap-2">
                                        <div className="min-w-0 flex-1">
                                            <h3 className="break-words text-base font-extrabold capitalize text-navy-900">{booking.type} counselling{booking.counsellorName ? ` · ${booking.counsellorName}` : ''}</h3>
                                            <p className="mt-1.5 break-words text-sm font-semibold text-ink">{booking.status === 'requested' && booking.scheduledAt ? 'Preferred: ' : ''}{bookingDateLabel(booking.scheduledAt)}</p>
                                            <p className="mt-1 flex flex-wrap gap-x-2 gap-y-1 text-xs text-ink-soft">
                                                {booking.durationMinutes > 0 ? <span>{booking.durationMinutes} min</span> : null}
                                                {booking.mode ? <span>{booking.mode}</span> : null}
                                                {group.key === 'unscheduled' && booking.preferredTimeLabel ? <span>Preferred: {booking.preferredTimeLabel}</span> : null}
                                            </p>
                                            <p className="mt-1 break-all text-xs text-ink-soft">Reference <span className="font-semibold text-ink">{booking.reference}</span></p>
                                        </div>
                                        <Badge tone={status.tone}>{status.label}</Badge>
                                    </div>
                                    {booking.studentSummary ? (
                                        <div className="mt-3 rounded-xl bg-muted/65 p-3 text-sm leading-relaxed text-ink">
                                            <p className="font-bold text-navy-900">Counsellor summary</p>
                                            <p className="mt-1 whitespace-pre-wrap break-words">{booking.studentSummary}</p>
                                        </div>
                                    ) : null}
                                    {active || (booking.status === 'completed' && !booking.feedback?.rating) ? (
                                        <div className="mt-3 space-y-2 border-t border-line pt-3">
                                            {active && meetingUrl ? (
                                                <SafeLink href={meetingUrl} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800">Join session</SafeLink>
                                            ) : active ? <p className="text-xs leading-relaxed text-ink-soft">{booking.status === 'requested' ? 'Awaiting counsellor and time confirmation. No meeting link is available yet.' : 'Meeting link not recorded. Check your booking details or contact support if it is needed.'}</p> : null}
                                            <BookingActions bookingId={String(booking._id)} canModify={active} canReview={booking.status === 'completed' && !booking.feedback?.rating} />
                                        </div>
                                    ) : null}
                                </li>
                            );
                        })}
                    </ul>
                </SectionCard>
            ))}
        </div>
    );
}
