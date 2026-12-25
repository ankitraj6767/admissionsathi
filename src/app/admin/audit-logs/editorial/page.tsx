import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { Badge } from '@/components/ui/primitives';
import { SectionCard } from '@/components/shared/content-blocks';
import { requirePermissionPage } from '@/lib/auth/session';
import { EDITORIAL_REVIEW_LIMIT, editorialReviewHref, parseEditorialQuery, permittedEditorialFamilies, type EditorialRow } from '@/lib/admin/editorial-change-review';
import { getEditorialChangeReview } from '@/services/admin/editorial-change-review.service';
import { formatDate } from '@/lib/utils';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Editorial change review' };
const labels = { create: 'Record created', update: 'Record edited', soft_delete: 'Record archived', delete: 'Record deleted', restore: 'Record restored', bulk_status: 'Bulk status operation' };
const statusLabel = (value: string | undefined) => value?.replace(/_/g, ' ') ?? 'Not recorded';

function EventRow({ row, currentUnavailable, listHref }: { row: EditorialRow; currentUnavailable: boolean; listHref: string }) {
    return <li className="space-y-2 rounded-xl border border-line bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
            <Badge tone={row.outcome === 'success' ? 'green' : row.outcome === 'denied' ? 'amber' : 'neutral'}>{row.outcome === 'success' ? 'Recorded success' : row.outcome}</Badge>
            <h3 className="font-extrabold text-navy-800">{labels[row.action]}</h3>
            <time dateTime={row.recordedAt} className="ml-auto text-xs text-ink-soft">{row.recordedAt ? formatDate(row.recordedAt, { dateStyle: 'medium', timeStyle: 'short', timeZone: 'Asia/Kolkata' }) + ' IST' : 'Time unavailable'}</time>
        </div>
        {row.before !== undefined || row.after !== undefined ? <p className="text-sm text-ink">Logged status fields: <strong>{statusLabel(row.before)} → {statusLabel(row.after)}</strong>. This is the recorded operation metadata, not current state.</p> : <p className="text-xs text-ink-soft">No status values recorded for this event. Other changed fields are intentionally not displayed.</p>}
        {row.action === 'bulk_status' ? <p className="text-sm text-ink">{row.selectedCount !== undefined ? `${row.selectedCount} records selected (not a verified updated count).` : 'Selected count unavailable.'} Individual target IDs were not recorded by this audit action. <Link href={listHref} className="font-bold text-navy-700 underline">Open resource list</Link></p>
            : row.current ? <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-page p-3">
                <div className="min-w-0">
                    <p className="break-words font-bold text-navy-800">{row.current.title}</p>
                    <p className="text-xs text-ink-soft">Current database status: {statusLabel(row.current.status)}{row.current.archived ? ' · Archived' : ''}</p>
                </div>
                <Link className="inline-flex min-h-10 items-center rounded-lg border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600" href={row.current.href}>Open record</Link>
            </div> : <p className="text-sm text-ink-soft">{currentUnavailable ? 'Current record lookup unavailable.' : 'No current record found for this event, or no valid record ID was recorded.'} <Link href={listHref} className="font-bold text-navy-700 underline">Open resource list</Link></p>}
    </li>;
}

export default async function EditorialChangeReviewPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('audit.view');
    const families = permittedEditorialFamilies(actor);
    const query = parseEditorialQuery(await searchParams, families);
    const resource = families.find(f => f.key === query?.family);
    const report = query && resource ? await getEditorialChangeReview(actor, query) : null;
    return <div className="mx-auto max-w-[1400px] space-y-4">
        <AdminPageHeader title="Editorial change review" icon="Eye" description="Review recent recorded CMS operations against the current database, without reading private audit payloads." breadcrumbs={[{ label: 'Audit logs', href: '/admin/audit-logs' }, { label: 'Editorial review' }]} />
        <SectionCard title="Audit history is not deployment history" icon="Info">
            <p className="text-sm leading-relaxed text-ink">This is a read-only, bounded sample of existing generic CMS audit events. Actor identity, private audit fields, raw before/after payloads, and member records are excluded. Logging is best effort: direct imports, other editors, failed audit writes and other workflows may not appear. This is not an exhaustive change log or a verified publication receipt.</p>
            <p className="mt-2 text-sm leading-relaxed text-ink">Public catalogue and static HTML changes require a fresh production build. News may use live or cached routes, while static references may still require a build. Current database status is not proof of deployed status. Verify the public URL after the authorized release.</p>
        </SectionCard>
        {families.length ? <form method="get" action="/admin/audit-logs/editorial" className="flex flex-wrap items-end gap-3 rounded-panel border border-line bg-white p-4 shadow-card">
            <label className="min-w-0 flex-1 text-xs font-semibold text-ink-soft">CMS family
                <select name="family" defaultValue={resource?.key ?? ''} className="mt-1 block h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink">
                    {!resource ? <option value="" disabled>Choose an authorized family</option> : null}
                    {families.map(f => <option key={f.key} value={f.key}>{f.label}</option>)}
                </select>
            </label>
            <label className="text-xs font-semibold text-ink-soft">Review period
                <select name="days" defaultValue={query?.days ?? 7} className="mt-1 block h-11 rounded-lg border border-line bg-white px-3 text-sm text-ink">
                    <option value="7">Last 7 days</option><option value="30">Last 30 days</option>
                </select>
            </label>
            <button type="submit" className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white">Review changes</button>
        </form> : null}
        {!query || !resource ? <SectionCard title="Choose an authorized public CMS family" icon="Info"><p className="text-sm text-ink-soft">No audit query was run for the requested family. Only families you can read are available.</p></SectionCard>
            : report ? <SectionCard title={resource.label + ' · recent recorded events'} icon="Eye">
                <p className="mb-3 text-sm text-ink-soft">{report.rows.length} usable events in the bounded selection{report.truncated ? `; more than ${EDITORIAL_REVIEW_LIMIT} matching events exist. Only the newest ${EDITORIAL_REVIEW_LIMIT} were sampled.` : '.'} {report.currentUnavailable ? 'Current record metadata lookup failed; missing links do not mean these records were deleted.' : ''}</p>
                {report.rows.length ? <ul className="space-y-3">{report.rows.map(row => <EventRow key={row.logId} row={row} listHref={'/admin/' + resource.key} currentUnavailable={report.currentUnavailable} />)}</ul> : <p className="text-sm text-ink">No usable recorded events were found in this period. This does not establish that no changes occurred.</p>}
                {query.days === 7 ? <Link href={editorialReviewHref(resource.key, 30)} className="mt-3 inline-flex min-h-10 items-center font-bold text-navy-700 underline">Inspect the last 30 days</Link> : null}
            </SectionCard> : <SectionCard title="Editorial history unavailable" icon="Info"><p className="text-sm text-ink-soft">The bounded audit query did not complete. Retry later; unavailable records are not a zero count.</p></SectionCard>}
    </div>;
}
