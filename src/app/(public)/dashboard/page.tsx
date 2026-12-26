import { IntentLink as Link } from '@/components/ui/intent-link';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge, IconTile } from '@/components/ui/primitives';
import { DashboardReadUnavailable } from '@/components/dashboard/dashboard-read-unavailable';
import { readDashboardSection } from '@/lib/dashboard-read-health';
import { DashboardEmpty, DashboardTools } from '@/components/dashboard/dashboard-ui';
import { requireAuthPage } from '@/lib/auth/session';
import { listSavedItems } from '@/services/saved.service';
import { getBookingsForUser } from '@/services/counselling.service';
import { listUserPredictionSessions } from '@/services/predictor.service';
import { listUserLoanCalculations } from '@/services/finance.service';
import { formatDate } from '@/lib/utils';
import { bookingDateLabel, bookingStatus, dashboardAmount, dashboardRate, dashboardInternalLink, formatLoanTenure, groupDashboardBookings, predictionCountLabel, savedTypeMeta } from '@/lib/dashboard-presentation';

export default async function DashboardOverviewPage() {
    const actor = await requireAuthPage();
    const [savedRead, bookingRead, predictionRead, loanRead] = await Promise.all([
        readDashboardSection(() => listSavedItems(actor.id, { limit: 6 })),
        readDashboardSection(() => getBookingsForUser(actor.id)),
        readDashboardSection(() => listUserPredictionSessions(actor.id, 5)),
        readDashboardSection(() => listUserLoanCalculations(actor.id, 5)),
    ]);
    const saved = savedRead ?? [];
    const bookings = bookingRead ?? [];
    const predictions = predictionRead ?? [];
    const loans = loanRead ?? [];

    // The authenticated dashboard is request-dynamic; take one server-time snapshot.
    // eslint-disable-next-line react-hooks/purity
    const now = Date.now();
    const { scheduledNow, upcoming, unscheduled } = groupDashboardBookings(bookings, now);
    const requestsNeedingTime = bookings.filter(booking => booking.status === 'requested' && !upcoming.includes(booking)).length;
    // These are capped recent lists, not account totals. Display only what was fetched.
    const activity = [
        { label: 'Saved items', value: savedRead?.length, cap: 6, icon: 'Bookmark', href: '/dashboard/saved' },
        { label: 'Bookings', value: bookingRead?.length, cap: 50, icon: 'CalendarCheck', href: '/dashboard/bookings' },
        { label: 'Predictor runs', value: predictionRead?.length, cap: 5, icon: 'Target', href: '/dashboard/predictions' },
        { label: 'Loan calculations', value: loanRead?.length, cap: 5, icon: 'Calculator', href: '/dashboard/loans' },
    ];

    return (
        <div className="min-w-0 space-y-5">
            <DashboardTools />


            <SectionCard title="Upcoming counselling" icon="CalendarCheck" description="Recorded confirmed windows and nearest future requests from your recent account bookings." actions={<Link href="/dashboard/bookings" className="link-more">All bookings →</Link>}>
                {scheduledNow.length > 0 && <div className="mb-3 rounded-xl border border-navy-100 bg-navy-50 p-3">
                    <p className="text-sm font-bold text-navy-900">{scheduledNow.length} confirmed {scheduledNow.length === 1 ? 'session is' : 'sessions are'} within the recorded time window.</p>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">This does not report meeting activity or attendance. <Link href="/dashboard/bookings" className="font-bold underline">Open booking and joining details</Link>.</p>
                </div>}
                {requestsNeedingTime > 0 && <div className="mb-3 rounded-xl border border-orange-100 bg-orange-50 p-3 text-sm leading-relaxed text-orange-800">
                    <p className="font-semibold">{requestsNeedingTime} unconfirmed {requestsNeedingTime === 1 ? 'request has' : 'requests have'} no upcoming preferred time.</p>
                    <p className="mt-1 text-xs"><Link href="/dashboard/bookings" className="font-bold underline">Review the existing requests</Link> before creating another booking.</p>
                </div>}
                {unscheduled.length > 0 ? <p className="mb-3 rounded-xl border border-orange-100 bg-orange-50 p-3 text-sm leading-relaxed text-orange-700">{unscheduled.length} active booking {unscheduled.length === 1 ? 'record has' : 'records have'} no scheduled time recorded. Check your bookings for details.</p> : null}
                {bookingRead === null ? <DashboardReadUnavailable title="Could not load your bookings" /> : upcoming.length === 0 && scheduledNow.length === 0 ? (
                    <DashboardEmpty icon="CalendarCheck" title="No upcoming scheduled sessions in this list" description={requestsNeedingTime ? "Existing unconfirmed requests can be reviewed and updated where available." : "Book free counselling when you need help reviewing your shortlist, application steps or next decisions."} actions={requestsNeedingTime ? [{ label: 'My bookings', href: '/dashboard/bookings' }] : [{ label: 'Book free counselling', href: '/book-counselling' }, { label: 'My bookings', href: '/dashboard/bookings' }]} />
                ) : upcoming.length ? (
                    <ul className="space-y-2">
                        {upcoming.slice(0, 3).map((booking) => {
                            const status = bookingStatus(booking.status);
                            return (
                                <li key={String(booking._id)} className="flex min-w-0 flex-wrap items-start justify-between gap-3 rounded-xl border border-line px-3 py-3">
                                    <div className="min-w-0 flex-1">
                                        <p className="break-words text-sm font-bold capitalize text-navy-900">{booking.type} counselling{booking.counsellorName ? ` with ${booking.counsellorName}` : ''}</p>
                                        <p className="mt-1 break-words text-xs font-semibold text-ink-soft">{bookingDateLabel(booking.scheduledAt)}</p>
                                        <p className="mt-0.5 break-all text-xs text-ink-soft">Reference {booking.reference}</p>
                                    </div>
                                    <Badge tone={status.tone}>{status.label}</Badge>
                                </li>
                            );
                        })}
                    </ul>
                ) : null}
            </SectionCard>

            <section aria-labelledby="dashboard-activity" className="min-w-0 space-y-2">
                <div>
                    <h2 id="dashboard-activity" className="text-base font-extrabold text-navy-900">Recent account activity</h2>
                    <p className="mt-1 text-xs leading-relaxed text-ink-soft">The numbers below are records shown from recent account lists, not your lifetime totals.</p>
                </div>
                <ul className="grid min-w-0 grid-cols-2 gap-2 sm:gap-3 xl:grid-cols-4">
                    {activity.map((stat) => (
                        <li key={stat.label} className="min-w-0">
                            <Link href={stat.href} className="flex h-full min-w-0 flex-col gap-2 rounded-2xl border border-line bg-white p-3 shadow-xs transition-colors hover:border-navy-200 hover:bg-navy-50/50 sm:p-4">
                                <IconTile icon={stat.icon} tone="navy" size="sm" />
                                <span className="break-words text-sm font-bold leading-snug text-navy-900">{stat.label}</span>
                                <span className="flex flex-wrap items-baseline gap-1.5">
                                    {stat.value === undefined ? <>
                                        <span className="text-sm font-extrabold text-navy-900">Unavailable</span>
                                        <span className="text-xs text-ink-soft">Count not confirmed</span>
                                    </> : <>
                                        <span className="text-lg font-extrabold text-navy-900 tabular-nums">{stat.value}</span>
                                        <span className="text-xs text-ink-soft">shown · up to {stat.cap}</span>
                                    </>}
                                </span>
                            </Link>
                        </li>
                    ))}
                </ul>
            </section>

            <div className="grid min-w-0 gap-4 xl:grid-cols-2">
                <SectionCard title="Recently saved" icon="Bookmark" actions={<Link href="/dashboard/saved" className="link-more">View saved →</Link>}>
                    {savedRead === null ? <DashboardReadUnavailable title="Could not load saved items" /> : saved.length === 0 ? (
                        <DashboardEmpty icon="Bookmark" title="Nothing saved yet" description="Save college profiles to create a shortlist you can return to from this account." actions={[{ label: 'Browse colleges', href: '/colleges' }, { label: 'Find matches', href: '/college-match' }]} />
                    ) : (
                        <ul className="space-y-2">
                            {saved.map((item) => {
                                const href = dashboardInternalLink(item.href);
                                return (
                                    <li key={item.id} className="min-w-0 rounded-xl border border-line">
                                        {href ? (
                                            <Link href={href} className="flex min-h-11 min-w-0 flex-wrap items-center justify-between gap-2 px-3 py-2.5 hover:bg-navy-50/50">
                                                <span className="min-w-0 flex-1 break-words text-sm font-semibold text-navy-900">{item.entityName}</span>
                                                <Badge tone="neutral">{savedTypeMeta(item.entityType).label}</Badge>
                                            </Link>
                                        ) : (
                                            <div className="p-3 text-sm text-ink"><p className="break-words font-semibold">{item.entityName}</p><p className="mt-1 text-xs text-ink-soft">{item.availability === 'unconfirmed' ? 'Saved link temporarily unconfirmed' : 'Saved item no longer available in the public catalogue'}</p></div>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </SectionCard>

                <SectionCard title="Latest predictor runs" icon="Target" actions={<Link href="/dashboard/predictions" className="link-more">History →</Link>}>
                    {predictionRead === null ? <DashboardReadUnavailable title="Could not load predictor history" /> : predictions.length === 0 ? (
                        <DashboardEmpty icon="Target" title="No predictor runs yet" description="Explore past cutoff-based estimates where data is available, and confirm the current official admission rules." actions={[{ label: 'Open predictors', href: '/predictors' }, { label: 'Compare priorities', href: '/college-decision' }]} />
                    ) : (
                        <ul className="space-y-2">
                            {predictions.map((session) => (
                                <li key={String(session._id)} className="min-w-0 rounded-xl border border-line p-3">
                                    <p className="break-words text-sm font-bold capitalize text-navy-900">{session.predictorSlug ? session.predictorSlug.replace(/-/g, ' ') : 'Recorded predictor run'}</p>
                                    <p className="mt-1 text-xs text-ink-soft">{predictionCountLabel(session.resultCount)} · {formatDate(session.createdAt)}</p>
                                </li>
                            ))}
                        </ul>
                    )}
                </SectionCard>
            </div>

            <SectionCard title="Recent loan calculations" icon="Calculator" description="Saved estimates, not current lender offers." actions={<Link href="/dashboard/loans" className="link-more">All scenarios →</Link>}>
                {loanRead === null ? <DashboardReadUnavailable title="Could not load loan calculations" /> : loans.length === 0 ? <DashboardEmpty icon="Calculator" title="No saved loan calculations" description="Review education costs and save an EMI scenario if you want to compare your own estimates." actions={[{ label: 'Open calculator', href: '/education-loans/calculator' }, { label: 'Explore scholarships', href: '/scholarships' }]} /> : (
                    <ul className="space-y-2">
                        {loans.map((loan) => (
                            <li key={String(loan._id)} className="flex min-w-0 flex-wrap items-start justify-between gap-2 rounded-xl border border-line p-3 text-sm">
                                <div className="min-w-0">
                                    <p className="break-words font-bold text-navy-900">{dashboardAmount(loan.loanAmount)} · {dashboardRate(loan.interestRate)}</p>
                                    <p className="mt-1 text-xs text-ink-soft">Tenure {formatLoanTenure(loan.tenureMonths)}</p>
                                </div>
                                <div className="min-w-0 text-xs text-ink-soft">
                                    <p className="break-words font-semibold text-ink">Estimated EMI {dashboardAmount(loan.emi)}</p>
                                    <p className="mt-1 break-words">Total {dashboardAmount(loan.totalRepayment)}</p>
                                </div>
                            </li>
                        ))}
                    </ul>
                )}
            </SectionCard>
        </div>
    );
}
