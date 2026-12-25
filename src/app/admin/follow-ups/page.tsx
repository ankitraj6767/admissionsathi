import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { Badge } from '@/components/ui/primitives';
import { SectionCard } from '@/components/shared/content-blocks';
import { requireStaffPage } from '@/lib/auth/session';
import { FOLLOW_UP_LIMIT, followUpFilters, followUpHref, parseFollowUpQuery, permittedFollowUpScopes, type FollowUpRow, type FollowUpScope } from '@/lib/admin/follow-up-queue';
import { getFollowUpQueue } from '@/services/admin/follow-up-queue.service';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Follow-up work queue' };
const dateLabel = (value: string | undefined) => value ? formatDate(value, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) + ' IST' : 'No valid date recorded';

function QueueRecord({ row, family }: { row: FollowUpRow; family: FollowUpScope }) {
    const booking = family === 'bookings';
    return <li className="space-y-3 rounded-xl border border-line bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
                <h3 className="font-extrabold text-navy-800">{row.reference ?? (booking ? 'Booking reference unavailable' : 'Lead reference unavailable')}</h3>
                <div className="mt-2 flex flex-wrap gap-2">
                    <Badge tone="navy">{row.status.replace(/_/g, ' ')}</Badge>
                    {row.priority ? <Badge tone={row.priority === 'urgent' || row.priority === 'high' ? 'amber' : 'neutral'}>{row.priority} priority</Badge> : null}
                    <Badge tone={row.assigned ? 'neutral' : 'amber'}>{row.assigned ? 'Assignment recorded' : 'No valid assignment'}</Badge>
                </div>
            </div>
            <Link href={row.href} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">Open {booking ? 'booking' : 'lead'}</Link>
        </div>
        <dl className="grid gap-2 rounded-lg bg-page p-3 text-sm sm:grid-cols-2">
            <div><dt className="text-xs font-bold text-ink-soft">Recorded follow-up</dt><dd className="text-ink">{dateLabel(row.followUpAt)}</dd></div>
            {booking ? <div><dt className="text-xs font-bold text-ink-soft">{row.status === 'requested' ? 'Requested time (not confirmed)' : 'Recorded session start'}</dt><dd className="text-ink">{dateLabel(row.scheduledAt)}</dd></div> : <div><dt className="text-xs font-bold text-ink-soft">Created</dt><dd className="text-ink">{dateLabel(row.createdAt)}</dd></div>}
        </dl>
        {!booking ? <p className="text-xs leading-relaxed text-ink-soft">{row.duplicate ? 'Duplicate marker recorded: inspect related lead before contacting. ' : ''}{row.contactConsent === 'recorded' ? 'Contact consent flag recorded; confirm current account/contact preferences before outreach.' : 'No contact consent flag recorded. Do not assume permission to contact.'}</p>
            : row.status === 'requested' ? <p className="text-xs leading-relaxed text-ink-soft">A request is not a reserved appointment; review assignment, availability and contact authorization in the detail record.</p>
                : row.status === 'completed' ? <p className="text-xs leading-relaxed text-ink-soft">The session is marked complete, but an explicit follow-up timestamp remains recorded. Check its actual completion in the detail before contacting.</p> : null}
    </li>;
}
export default async function FollowUpQueuePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requireStaffPage();
    const scopes = permittedFollowUpScopes(actor);
    if (!scopes.length) redirect('/403');
    const query = parseFollowUpQuery(await searchParams, actor);
    const scope = scopes.find(item => item.key === query?.family);
    const report = query && scope ? await getFollowUpQueue(actor, query) : null;
    return <div className="mx-auto max-w-[1400px] space-y-4">
        <AdminPageHeader title="Follow-up work queue" icon="CalendarCheck" description="Prioritise actual recorded follow-up times and counselling requests without exposing contact details in the queue." breadcrumbs={[{ label: 'Follow-ups' }]} />
        <SectionCard title="Work queue, not contact or completion authorization" icon="Info">
            <p className="text-sm leading-relaxed text-ink">Times are recorded database values in IST. A passed time does not prove a follow-up was missed, and an assignment does not verify current counsellor availability. Check the existing detail and timeline before acting. This queue does not send messages, change status, or infer contact consent.</p>
            <p className="mt-2 text-xs text-ink-soft">Converted, lost and closed leads are excluded. Cancelled and no-show bookings are excluded. Completed sessions appear only in date-due follow-up filters when an explicit timestamp remains. A requested booking is not a reservation; a past confirmed start does not prove completion or non-attendance.</p>
        </SectionCard>
        <nav aria-label="Follow-up areas" className="grid gap-2 sm:grid-cols-2">
            {scopes.map(item => <Link href={followUpHref(item.key)} key={item.key} aria-current={item.key === scope?.key ? 'page' : undefined} className={'rounded-xl border px-4 py-3 text-sm font-bold text-navy-800 focus-visible:outline-2 focus-visible:outline-navy-600 ' + (item.key === scope?.key ? 'border-navy-400 bg-navy-50' : 'border-line bg-white hover:border-navy-300')}>{item.label}</Link>)}
        </nav>
        {!query || !scope ? <SectionCard title="Choose an authorized queue" icon="Info"><p className="text-sm text-ink-soft">No data query was run for the requested area or filter.</p></SectionCard> : <>
            <nav aria-label="Queue filters" className="flex flex-wrap gap-2">
                {followUpFilters(scope.key).map(filter => <Link href={followUpHref(scope.key, filter.key)} key={filter.key} aria-current={filter.key === query.filter ? 'page' : undefined} className={'inline-flex min-h-10 items-center rounded-lg border px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-navy-600 ' + (filter.key === query.filter ? 'border-navy-400 bg-navy-50 text-navy-800' : 'border-line bg-white text-navy-700 hover:border-navy-300')}>{filter.label}</Link>)}
            </nav>
            {report ? <SectionCard title={followUpFilters(scope.key).find(f => f.key === query.filter)!.label} icon="ListChecks">
                <p className="mb-3 text-sm text-ink-soft">{report.rows.length} usable records in this bounded view{report.truncated ? `; more than ${FOLLOW_UP_LIMIT} records match. Showing only the first ${FOLLOW_UP_LIMIT}.` : '.'} Records may appear in multiple filters.</p>
                {report.rows.length ? <ul className="grid gap-3 lg:grid-cols-2">{report.rows.map(row => <QueueRecord key={row.id} row={row} family={scope.key} />)}</ul> : <p className="text-sm text-ink">No usable records in this available selection.</p>}
                <Link href={scope.key === 'leads' ? '/admin/leads' : '/admin/counselling'} className="mt-4 inline-flex min-h-10 items-center font-bold text-navy-700 underline">Open full authorized {scope.key === 'leads' ? 'lead list' : 'booking list'}</Link>
            </SectionCard> : <SectionCard title="Queue unavailable" icon="Info"><p className="text-sm text-ink-soft">The bounded query did not complete. Try again later; unavailable is not a zero count.</p></SectionCard>}
        </>}
    </div>;
}
