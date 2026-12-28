import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {ClatRankSummaryRows} from '@/components/predictors/clat-rank-summary-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {CLAT_COUNTS,CLAT_PROGRAMMES,CLAT_RESERVATIONS,CLAT_ROUND_SOURCE,CLAT_ROUND_REVIEWED,
    parseClatFilters,queryClatRows,clatHref} from '@/lib/clat-historical-ranks';

export const metadata:Metadata=buildMetadata({
    title:'CLAT UG Historical Cutoff Ranks | 2026 First Provisional List',
    description:'Explore Consortium of National Law Universities CLAT 2026 UG First Provisional Allotment List cutoff summaries across exact programme and reservation categories. AIR and category rank are separate historical metrics.',
    path:'/clat-historical-ranks',
});
const fmt=(n:number)=>n.toLocaleString('en-IN');

export default async function ClatHistoricalRanksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseClatFilters(await searchParams);
    const result=filters.invalid?null:queryClatRows(filters);
    return <>
        <PageHeader eyebrow="Official law admission evidence" title="CLAT UG historical cutoff ranks"
            description="CLAT 2026 · First Provisional Allotment List · Separate AIR and exact category rank cutoffs"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'CLAT historical ranks'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-label="Official source coverage">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[CLAT_COUNTS.programmes,'UG programme/list entries'],[CLAT_COUNTS.reservationRows,'Reservation cutoff rows'],[CLAT_COUNTS.airValues,'Numeric AIR cutoffs'],[CLAT_COUNTS.categoryRankValues,'Numeric category rank cutoffs']].map(([count,label])=><div key={label} className="rounded-xl bg-muted p-3">
                        <p className="text-xl font-extrabold text-ink">{fmt(Number(count))}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p>
                    </div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Official Consortium of National Law Universities first provisional 2026 undergraduate list. Only the published aggregate cutoff summary tables are used; no individual candidate records are shown. These are initial provisional results, not final admission ranks or a future prediction.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Horizontal reservation overlaps vertical categories; do not sum listed seats to infer capacity. The issuer’s <strong>**</strong> marker means deemed fulfilled by adequate representation within vertical reservations; a dash or blank does not establish a numeric rank or zero. {CLAT_COUNTS.deemedFulfilled} deemed-fulfilled rows and {CLAT_COUNTS.unlisted} unlisted ranks are preserved.</p>
                <a href={CLAT_ROUND_SOURCE} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open Consortium’s official list index ↗</a>
                <p className="text-xs text-ink-soft">Reviewed {CLAT_ROUND_REVIEWED} IST. Institution or programme labels follow the exact issuer index.</p>
            </section>

            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="clat-filter-title">
                <h2 id="clat-filter-title" className="text-lg font-extrabold text-ink">Filter the official cutoff summaries</h2>
                <form action="/clat-historical-ranks" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label htmlFor="clat-programme" className="min-w-0 text-sm font-bold text-ink">University / programme list
                        <select id="clat-programme" name="programme" defaultValue={filters.entryId===null?'':String(filters.entryId)} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All UG programme lists</option>
                            {CLAT_PROGRAMMES.map(entry=><option key={entry.id} value={entry.id}>{entry.label}</option>)}
                        </select>
                    </label>
                    <label htmlFor="clat-type" className="text-sm font-bold text-ink">Reservation type
                        <select id="clat-type" name="type" defaultValue={filters.type} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">Both types</option><option value="vertical">Vertical</option><option value="horizontal">Horizontal</option>
                        </select>
                    </label>
                    <label htmlFor="clat-reservation" className="min-w-0 text-sm font-bold text-ink">Exact reservation
                        <select id="clat-reservation" name="reservation" defaultValue={filters.reservation} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All (no personal rank comparison)</option>
                            {CLAT_RESERVATIONS.map(option=><option key={option.key} value={option.key}>{option.type==='vertical'?'Vertical':'Horizontal'} · {option.label}</option>)}
                        </select>
                    </label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
                        <button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button>
                        <Link href="/clat-historical-ranks" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link>
                    </div>
                </form>
            </section>

            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="clat-record-title">
                <h2 id="clat-record-title" className="text-lg font-extrabold text-ink">Historical cutoff records</h2>
                {!result?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">An unrecognised or repeated filter was supplied. Reset or choose listed values.</p>:
                    result.total===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No exact reservation and programme match. Review the institution’s published reservation categories.</p>:<>
                        <p role="status" className="mb-4 mt-2 text-sm text-ink-soft">{fmt(result.total)} matching cutoff rows · {fmt(result.numeric)} numeric AIR cutoffs · page {result.page} of {result.pageCount}</p>
                        <ClatRankSummaryRows key={JSON.stringify([filters.entryId,filters.reservation])} rows={result.rows} reservation={filters.reservation} entryId={filters.entryId} sourceTotal={result.total}/>
                        {result.pageCount>1&&<nav aria-label="Historical rank records pages" className="mt-4 flex items-center justify-between gap-3">
                            {result.page>1?<Link href={clatHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}
                            <span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>
                            {result.page<result.pageCount?<Link href={clatHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}
                        </nav>}
                    </>}
            </section>
            <Link href="/du-clat-ilc-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore University of Delhi CLAT integrated law historical cutoff scores →</Link>
            <Link href="/ipu-law-round1-historical-ranks" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore separate GGSIPU integrated law Round 1 source rank pairs →</Link>
            <Link href="/ipu-law-round2-historical-ranks" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore separate GGSIPU integrated law Round 2 source rank pairs →</Link>
            <Link href="/ipu-law-round3-historical-ranks" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Explore separate GGSIPU integrated law Round 3 source rank pairs →</Link>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
