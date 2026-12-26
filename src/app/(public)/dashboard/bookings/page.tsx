import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { SafeLink } from '@/components/shared/safe-link';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { BookingActions } from '@/components/dashboard/booking-actions';
import { DashboardEmpty, DashboardIntro } from '@/components/dashboard/dashboard-ui';
import { requireAuthPage } from '@/lib/auth/session';
import { getBookingsForUser } from '@/services/counselling.service';
import { safeRecordedMeetingLink } from '@/lib/counselling/meeting-link';
import { bookingDateLabel, bookingStatus, groupDashboardBookings, isUpcomingBooking, isWithinConfirmedBookingWindow, bookingTimestamp } from '@/lib/dashboard-presentation';

export default async function BookingsPage() {
    const actor = await requireAuthPage();
    const bookings = await readDashboardSection(() => getBookingsForUser(actor.id));
    if (bookings === null) return (
        <div className="min-w-0 space-y-4">
            <DashboardIntro title="My counselling bookings" description="Your booking details could not be loaded. No session status or count can be confirmed right now." />
            <DashboardReadUnavailable title="Could not load your bookings" />
        </div>
    );
    // The authenticated dashboard is request-dynamic; take one server-time snapshot.
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();
    const { scheduledNow, upcoming, unscheduled, history } = groupDashboardBookings(bookings, now);
    const groups = [
        { key: 'scheduled-now', title: 'Within your scheduled session window', rows: scheduledNow, icon: 'CalendarCheck', description: 'The recorded confirmed time is in progress by schedule only. Actual attendance or meeting activity is not known.' },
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
                            const upcoming = isUpcomingBooking(booking, now);
                            const inWindow = isWithinConfirmedBookingWindow(booking, now);
                            const canOpenConfirmation = (upcoming || inWindow) && (booking.status === 'confirmed' || booking.status === 'rescheduled');
                            const meetingUrl = canOpenConfirmation && booking.mode === 'Video Call' ? safeRecordedMeetingLink(booking.status, booking.meetingLink) : undefined;
                            const canModify = Boolean(booking.actionRevision) && (upcoming || booking.status === 'requested');
                            const canReview = booking.status === 'completed' && !booking.feedback?.rating;
                            const preferred = bookingTimestamp(booking.scheduledAt);
                            const pastRequest = booking.status === 'requested' && preferred !== null && preferred <= now;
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
                                    {upcoming || inWindow || canReview || booking.status === 'requested' ? (
                                        <div className="mt-3 space-y-2 border-t border-line pt-3">
                                            {meetingUrl ? (
                                                <SafeLink href={meetingUrl} className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white hover:bg-navy-800">Join session</SafeLink>
                                            ) : canOpenConfirmation && booking.mode === 'Phone Call' ? (
                                                <p className="text-xs leading-relaxed text-ink-soft">Phone session recorded. No video meeting link is required. Check your confirmation or <Link href="/contact" className="font-bold underline">contact support</Link> for arrangements.</p>
                                            ) : canOpenConfirmation ? (
                                                <p className="text-xs leading-relaxed text-ink-soft">Video joining details are not available in this record. Check your confirmation or <Link href="/contact" className="font-bold underline">contact support</Link>.</p>
                                            ) : upcoming && booking.status === 'requested' ? (
                                                <p className="text-xs leading-relaxed text-ink-soft">Awaiting counsellor and time confirmation. No meeting link is available yet.</p>
                                            ) : null}
                                            {inWindow && <p className="text-xs leading-relaxed text-ink-soft">The recorded time window is current. This does not confirm the session has begun or who is attending. Refresh this page for the latest booking status.</p>}
                                            {pastRequest && <p className="text-xs leading-relaxed text-ink-soft">Your preferred time passed without a recorded confirmation. This request is not recorded as cancelled. {canModify ? 'Update the same request or cancel it below.' : 'Refresh the booking or ask support to make a change.'} <Link href="/contact" className="font-bold underline">Ask support</Link>.</p>}
                                            {booking.status === 'requested' && preferred === null ? <p className="text-xs leading-relaxed text-ink-soft">No confirmed time is recorded. {canModify ? 'Choose a preferred time for this existing request or cancel it below.' : 'Refresh the booking or contact support to make a change.'}</p> : null}
                                            {upcoming && !canModify ? <p className="text-xs leading-relaxed text-ink-soft">Booking changes are not available for this record. Refresh or <Link href="/contact" className="font-bold underline">contact support</Link>.</p> : null}
                                            {canModify || canReview ? <BookingActions bookingId={String(booking._id)} expectedRevision={booking.actionRevision} canModify={canModify} canReview={canReview} /> : null}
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
