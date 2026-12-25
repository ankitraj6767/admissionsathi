import type { Metadata } from 'next';
import { IntentLink as Link } from '@/components/ui/intent-link';
import { AdminPageHeader } from '@/components/admin/admin-page-header';
import { SectionCard } from '@/components/shared/content-blocks';
import { Badge } from '@/components/ui/primitives';
import { Icon } from '@/components/ui/icon';
import { requirePermissionPage } from '@/lib/auth/session';
import { freshnessHref, parseFreshnessQuery, SOURCE_FILTERS, SOURCE_PAGE_SIZE, SOURCE_SCAN_LIMIT, type ReviewDate, type FreshnessRow, type SourceLink } from '@/lib/admin/source-freshness';
import { getSourceFreshness, permittedSourceFamilies } from '@/services/admin/source-freshness.service';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Source freshness review' };
const fmt = (value: number) => value.toLocaleString('en-IN');

function DateState({ date }: { date: ReviewDate }) {
    return (
        <span className="inline-flex flex-wrap items-center gap-2 text-xs">
            <Badge tone={date.state === 'recent' ? 'neutral' : 'amber'}>{{
                recent: 'Within review interval', overdue: 'Recheck due', unknown: 'Date missing', invalid: 'Date invalid', future: 'Future-dated',
            }[date.state]}</Badge>
            <span className="text-ink-soft">{date.day ? date.day : 'No valid date'}{date.ageDays !== undefined ? ' · ' + date.ageDays + ' days ago' : ''}</span>
        </span>
    );
}

function EvidenceSourceLink({ source }: { source: SourceLink }) {
    return source.href ? (
        <a href={source.href} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-600">{source.label} <Icon name="ExternalLink" className="h-3.5 w-3.5" /></a>
    ) : <span className="text-xs text-ink-soft">{source.label}: not available as a safe public link</span>;
}

function ReviewRecord({ row }: { row: FreshnessRow }) {
    return (
        <li className="rounded-xl border border-line bg-white p-4 shadow-card">
            <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="min-w-0">
                    <h3 className="break-words font-extrabold text-navy-800">{row.title}</h3>
                    <p className="mt-1 text-xs text-ink-soft">{[row.status, row.context].filter(Boolean).join(' · ')}</p>
                </div>
                <Link href={row.href} className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-line px-3 text-sm font-bold text-navy-700 hover:border-navy-300 focus-visible:outline-2 focus-visible:outline-navy-600">{row.schedules ? 'Open programme record' : 'Open review record'} <Icon name="ChevronRight" /></Link>
            </div>
            <div className="mt-3"><DateState date={row.date} /></div>
            {row.links.length ? <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">{row.links.map((source) => <EvidenceSourceLink key={source.label} source={source} />)}</div> : null}
            {row.gaps.length ? (
                <ul className="mt-2 flex flex-wrap gap-1.5">{row.gaps.map(gap => <li key={gap}><Badge tone="amber">{gap}</Badge></li>)}</ul>
            ) : <p className="mt-2 text-xs text-ink-soft">No listed freshness or evidence gaps detected. This is not independent verification.</p>}
            {row.schedules ? (
                <details className="mt-3 rounded-lg border border-line px-3">
                    <summary className="cursor-pointer py-3 text-sm font-bold text-navy-700">Inspect {fmt(row.schedules.length)} of {fmt(row.scheduleCount ?? row.schedules.length)} recorded fee schedule metadata rows</summary>
                    <ul className="divide-y divide-line pb-2">
                        {row.schedules.map((schedule, index) => (
                            <li key={index} className="py-2">
                                <p className="text-xs font-bold text-ink">Academic cycle: {schedule.cycle || 'Not recorded'} {schedule.historical ? ' · Historical' : ' · Current applicability not independently verified'}</p>
                                <DateState date={schedule.date} />
                                <div><EvidenceSourceLink source={schedule.source} /></div>
                                <p className="text-xs text-ink-soft">{schedule.hasFacts ? 'Fee facts are recorded; amounts and category applicability are not checked here.' : 'No fee-fact structure recorded.'}</p>
                            </li>
                        ))}
                    </ul>
                    <p className="pb-3 text-xs text-ink-soft">Fee evidence corrections require the reviewed source manifest/import process; the programme editor is for programme identity and admissions provenance, not fee schedule writes.</p>
                </details>
            ) : null}
        </li>
    );
}

export default async function SourceFreshnessPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
    const actor = await requirePermissionPage('college.read');
    const families = permittedSourceFamilies(actor);
    const query = parseFreshnessQuery(await searchParams, families);
    if (!query) return null;
    const family = families.find(item => item.key === query.family)!;
    const report = await getSourceFreshness(actor, query);
    const pages = report ? Math.max(1, Math.ceil(report.matches / SOURCE_PAGE_SIZE)) : 1;
    return (
        <div className="mx-auto max-w-[1500px] space-y-4">
            <AdminPageHeader title="Source freshness review" icon="ShieldCheck" description="Prioritise real source rechecks by stored evidence date and completeness, without automatically changing public claims." breadcrumbs={[{ label: 'Catalogue quality', href: '/admin/catalogue-quality' }, { label: 'Source freshness' }]} />
            <SectionCard title="Evidence review, not automatic verification" icon="Info">
                <p className="text-sm leading-relaxed text-ink">Review intervals are internal editorial reminders, not official validity deadlines. A recorded retrieval date indicates when a source was last documented; a recent date does not prove the link still works, or confirm current admission, fee, ranking, eligibility or loan terms. Historical rankings and fee schedules remain historical. This page does not fetch sources, update review dates or publish anything.</p>
                <p className="mt-2 text-xs text-ink-soft">Institution identity/source-note coverage is available in <Link href="/admin/catalogue-quality" className="font-bold text-navy-700 underline">Catalogue quality</Link>; college profiles do not have a dedicated identity retrieval-date field. Never substitute last edited time for source review time.</p>
            </SectionCard>
            <nav aria-label="Evidence families" className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                {families.map(item => <Link key={item.key} href={freshnessHref(query, { family: item.key, q: '', page: 1, filter: 'review' })} aria-current={family.key === item.key ? 'page' : undefined}
                    className={'rounded-xl border p-3 focus-visible:outline-2 focus-visible:outline-navy-600 ' + (item.key === family.key ? 'border-navy-400 bg-navy-50' : 'border-line bg-white hover:border-navy-300')}>
                    <span className="block text-sm font-bold text-navy-800">{item.label}</span>
                    <span className="mt-1 block text-xs text-ink-soft">{item.interval}-day editorial recheck interval</span>
                </Link>)}
            </nav>
            <SectionCard title={family.label} icon="BookOpenCheck" description={family.scope}>
                <form method="get" action="/admin/catalogue-quality/freshness" className="flex flex-wrap items-end gap-3">
                    <input type="hidden" name="family" value={family.key} />
                    <label className="min-w-0 flex-1 text-xs font-semibold text-ink-soft">Search known record name
                        <input name="q" type="search" maxLength={80} defaultValue={query.q} placeholder="Institution, programme, publisher or scheme" className="mt-1 block h-11 w-full rounded-lg border border-line bg-white px-3 text-sm text-ink" />
                    </label>
                    <label className="text-xs font-semibold text-ink-soft">Review filter
                        <select name="filter" defaultValue={query.filter} className="mt-1 block h-11 rounded-lg border border-line bg-white px-3 text-sm text-ink">
                            {SOURCE_FILTERS.map(item => <option key={item.key} value={item.key}>{item.label}</option>)}
                        </select>
                    </label>
                    <button type="submit" className="min-h-11 rounded-lg bg-navy-700 px-4 text-sm font-bold text-white">Inspect</button>
                    <Link href={freshnessHref(query, { q: '', filter: 'review', page: 1 })} className="inline-flex min-h-11 items-center rounded-lg border border-line px-3 text-sm font-bold text-navy-700">Reset</Link>
                </form>
                {report ? (
                    <>
                        <p className="mt-3 text-xs leading-relaxed text-ink-soft">{fmt(report.inspected)} inspected records, ordered oldest/missing source dates first. {report.truncated ? `Only the first ${fmt(SOURCE_SCAN_LIMIT)} records are inspected; use a narrower search. These are subset counts, not the full catalogue total.` : 'The bounded query returned all records in the selected scope.'} Indicators can overlap.</p>
                        <nav aria-label="Review filters" className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-5">
                            {SOURCE_FILTERS.map(item => <Link key={item.key} href={freshnessHref(query, { filter: item.key, page: 1 })} aria-current={query.filter === item.key ? 'page' : undefined} className={'rounded-xl border p-3 focus-visible:outline-2 focus-visible:outline-navy-600 ' + (query.filter === item.key ? 'border-navy-400 bg-navy-50' : 'border-line bg-white hover:border-navy-300')}>
                                <span className="block text-xs font-semibold text-ink-soft">{item.label}</span>
                                <span className="mt-1 block text-xl font-extrabold tabular-nums text-navy-800">{fmt(report.counts[item.key])}</span>
                            </Link>)}
                        </nav>
                    </>
                ) : <p role="status" className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">Source records could not be read. No review counts are reported.</p>}
            </SectionCard>
            {report ? (
                <>
                    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-extrabold text-navy-800">Review queue</h2><p className="text-xs text-ink-soft">{fmt(report.matches)} matching inspected records</p></div>
                    {report.rows.length ? <ul className="grid gap-3 xl:grid-cols-2">{report.rows.map(row => <ReviewRecord key={row.id} row={row} />)}</ul>
                        : <p className="rounded-xl border border-line bg-white p-4 text-sm text-ink-soft">No records match this page and filter in the inspected subset.</p>}
                    {pages > 1 || query.page > 1 ? <nav aria-label="Source review pagination" className="flex items-center justify-between gap-3">
                        {query.page > 1 ? <Link href={freshnessHref(query, { page: query.page - 1 })} className="rounded-xl border border-line px-4 py-2 text-sm font-bold">Previous</Link> : <span />}
                        <span className="text-xs text-ink-soft">Page {query.page} of {pages}</span>
                        {query.page < pages ? <Link href={freshnessHref(query, { page: query.page + 1 })} className="rounded-xl border border-line px-4 py-2 text-sm font-bold">Next</Link> : <span />}
                    </nav> : null}
                </>
            ) : null}
        </div>
    );
}
