import type { MccHistoricalPageInfo } from '@/lib/mcc-historical-page-summary';
import { mccHistoricalPageSummary } from '@/lib/mcc-historical-page-summary';
const fmt=(n:number)=>n.toLocaleString('en-IN');

export function MccHistoricalPageSummary({summary,pageInfo,onlyAtOrBetter,onChange}:{summary:ReturnType<typeof mccHistoricalPageSummary>;pageInfo:MccHistoricalPageInfo;onlyAtOrBetter:boolean;onChange:(checked:boolean)=>void}) {
    if (!summary) return <p role="status" className="mb-4 rounded-xl border border-line bg-muted p-3 text-sm text-ink-soft">Coverage summary unavailable because the displayed page does not match its reported group count. Individual comparisons are historical only.</p>;
    return <section aria-label="Historical rank comparison summary" className="mb-4 rounded-xl border border-navy-100 bg-white p-3 shadow-sm sm:p-4">
        <p className="text-xs font-bold uppercase tracking-wide text-navy-700">2026 MCC final Round 1 · evidence shortlist</p>
        <h3 className="mt-1 font-extrabold text-ink">{summary.complete?'Complete filtered selection':'This page only'}</h3>
        <p role="status" className="mt-1 text-sm text-ink-soft">{fmt(summary.displayed)} of {fmt(pageInfo.total)} matching source groups · Page {pageInfo.page} of {pageInfo.pageCount}{summary.complete?' · All filtered groups loaded.':' · Remaining pages not compared.'}</p>
        {pageInfo.institution?<p className="mt-1 break-words text-xs font-semibold text-ink [overflow-wrap:anywhere]">Exact institution source label: {pageInfo.institution}</p>:null}
        {pageInfo.search?<p className="mt-1 break-words text-xs text-ink-soft [overflow-wrap:anywhere]">Applied institution search: {pageInfo.search}</p>:<p className="mt-1 text-xs text-ink-soft">No institution search applied.</p>}
        <span role="status" className="sr-only">{fmt(summary.atOrBetter)} groups at or better, {fmt(summary.beyond)} beyond, {fmt(summary.notComparable)} not comparable.</span>
        <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
            <div className="min-w-0 rounded-lg bg-navy-50 p-3"><dt className="text-xs font-semibold leading-relaxed text-navy-800">At or better than last observed rank</dt><dd className="mt-1 text-xl font-extrabold text-navy-800">{fmt(summary.atOrBetter)}</dd></div>
            <div className="min-w-0 rounded-lg bg-amber-50 p-3"><dt className="text-xs font-semibold leading-relaxed text-amber-900">Beyond last observed rank</dt><dd className="mt-1 text-xl font-extrabold text-amber-900">{fmt(summary.beyond)}</dd></div>
            <div className="col-span-2 min-w-0 rounded-lg bg-muted p-3 sm:col-span-1"><dt className="text-xs font-semibold leading-relaxed text-ink-soft">Not comparable</dt><dd className="mt-1 text-xl font-extrabold text-ink">{fmt(summary.notComparable)}</dd></div>
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-ink-soft">Counts reflect observed allotment groups within these filters, not unique colleges, eligibility, seat availability, admission chances or all-India coverage.</p>
        {summary.complete?<label className="mt-2 flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink"><input type="checkbox" checked={onlyAtOrBetter} onChange={event=>onChange(event.target.checked)} className="size-5 shrink-0 accent-navy-700"/>Show only groups at or better than the last observed rank</label>:<p className="mt-2 text-sm font-semibold text-ink">Browse the remaining pages or narrow the institution search. Shortlist filtering is available only when all matching groups are loaded.</p>}
        {summary.complete&&onlyAtOrBetter?<p role="status" className="text-xs text-ink-soft">Showing {fmt(summary.atOrBetter)} of {fmt(summary.displayed)} groups. Clear the checkbox to restore all.</p>:null}
    </section>;
}
