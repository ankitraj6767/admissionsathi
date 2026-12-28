import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {BhuSourceArchiveLink} from '@/components/predictors/bhu-source-archive-link';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {BHU_SOURCE,BHU_OPTIONS,BHU_COUNTS,parseBhuFilters,queryBhuScores,bhuScoresHref} from '@/lib/bhu-cuet-spot1-historical-scores';

export const metadata:Metadata=buildMetadata({title:'BHU CUET Spot Round 1 historical scores | 2026 Spot Round 1',description:'Explore exact Banaras Hindu University 2026 Spot Round 1 official minimum scores by programme, unit and seat category. Historical evidence only.',path:'/bhu-cuet-spot1-historical-scores'});
const format=(n:number)=>n.toLocaleString('en-IN');
export default async function BhuHistoricalScoresPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseBhuFilters(await searchParams);
    const result=queryBhuScores(filters);
    return <>
        <PageHeader eyebrow="Official university allocation evidence" title="BHU CUET Spot Round 1 historical scores" description="2026 · Spot Round 1 · Exact programme, department / faculty and seat category"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'BHU historical scores'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold text-ink">Verified source and scope</h2>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[BHU_COUNTS.rows,'Portal-confirmed rows'],[BHU_COUNTS.units,'Literal unit labels'],[BHU_COUNTS.programmes,'Literal programme labels'],[BHU_COUNTS.categories,'Literal category labels']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{format(Number(n))}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">All {format(BHU_COUNTS.rows)} Spot Round 1 rows displayed in the official Banaras Hindu University portal match the corresponding official CSV records in source order. 60 CSV programme cells have one extra leading space compared with the portal; only that formatting difference is accepted, and exact portal programme labels are retained. The raw CSV row coordinates preserve the source location. The linked CSV contains {format(BHU_SOURCE.csvRows)} aggregate rows; {BHU_SOURCE.withheldWard} literal lowercase ward rows appear only in that CSV, not in the retrieved portal display, and are withheld here. No eligibility reason is inferred. SPOT categories are all literal lowercase labels; no category crosswalk or cross-round numerical comparison is inferred.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">Scores are the issuer’s literal minimum score values, not a national CUET rank or percentile. Programme-specific scoring bases and eligibility differ; do not rank across programmes or infer a 2027 threshold, admission probability, or offer. No personal score input is requested.</p>
                <p className="mt-2 text-xs text-ink-soft">{BHU_SOURCE.note} (historical issuer note). Reviewed {BHU_SOURCE.reviewed}.</p>
                <div className="mt-2 flex flex-wrap gap-x-4"><a className="inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={BHU_SOURCE.portal} target="_blank" rel="noopener noreferrer">Official BHU cutoff portal ↗</a><a className="inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={BHU_SOURCE.csv} target="_blank" rel="noopener noreferrer">Official Spot Round 1 aggregate CSV ↗</a></div>
                <BhuSourceArchiveLink/>
                <details className="mt-3 text-sm text-ink-soft"><summary className="cursor-pointer font-bold">Other portal rounds (counts only)</summary><p className="mt-2">The portal snapshot contained {format(BHU_COUNTS.portalTotal)} aggregate rows across 11 exact round labels, including four regular rounds and the separate Spot Round 1. This explorer includes only Spot Round 1; the other round scores are not included or compared.</p><ul className="mt-2 space-y-1">{BHU_SOURCE.roundCounts.map(([r,n])=><li key={String(r)}>{r}: {format(Number(n))}</li>)}</ul></details>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="bhu-filters">
                <h2 id="bhu-filters" className="text-lg font-extrabold text-ink">Find exact source records</h2>
                <form action="/bhu-cuet-spot1-historical-scores" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {([['unit','Department / faculty',BHU_OPTIONS.units],['programme','Exact programme',BHU_OPTIONS.programmes],['category','Seat category',BHU_OPTIONS.categories]] as const).map(([name,label,opts])=><label className="min-w-0 text-sm font-bold text-ink" key={name}>{label}<select name={name} defaultValue={filters[name]} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-2 text-sm text-ink"><option value="">All listed</option>{opts.map(v=><option key={v} value={v}>{v}</option>)}</select></label>)}
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button><Link href="/bhu-cuet-spot1-historical-scores" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
                </form>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="bhu-results">
                <h2 id="bhu-results" tabIndex={-1} className="scroll-mt-3 text-lg font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-navy-600">Spot Round 1 minimum scores</h2>
                {!result?<p role="alert" className="mt-3 text-sm font-semibold text-amber-900">Unrecognised or repeated filter. Reset filters or choose an exact listed value.</p>:result.total===0?<p role="status" className="mt-3 text-sm text-ink-soft">No source rows match these exact filters. This does not imply ineligibility or no seats.</p>:<>
                    <p role="status" className="my-3 text-sm text-ink-soft">{format(result.total)} matching rows · page {result.page} of {result.pageCount} · source order</p>
                    <div className="grid gap-2 sm:grid-cols-2">{result.rows.map(row=><article key={row.sourceRow} className="min-w-0 rounded-xl border border-line p-3"><p className="break-words text-sm font-bold text-ink">{row.programme}</p><p className="mt-1 break-words text-xs text-ink-soft">{row.unit}</p><p className="mt-2 text-xs text-ink-soft">{row.category} · source CSV row {row.sourceRow}</p><p className="mt-1 text-lg font-extrabold tabular-nums text-ink">{row.score} <span className="text-xs font-medium text-ink-soft">Min Score</span></p></article>)}</div>
                    {result.pageCount>1&&<nav aria-label="Source records pages" className="mt-4 flex items-center justify-between gap-2">{result.page>1?<Link href={bhuScoresHref(filters,result.page-1)+'#bhu-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}<span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>{result.page<result.pageCount?<Link href={bhuScoresHref(filters,result.page+1)+'#bhu-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}</nav>}
                </>}
            </section>
            <Link href="/bhu-cuet-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU Regular Round-1 scope →</Link>
            <Link href="/bhu-cuet-round3-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU Regular Round-3 scope →</Link>
            <Link href="/bhu-cuet-round4-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU Regular Round-4 scope →</Link>
            <Link href="/bhu-cuet-mopup1-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU UG MOP-UP Round-1 scope →</Link>
            <Link href="/bhu-cuet-mopup2-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU UG MOP-UP Round-2 scope →</Link>
            <Link href="/bhu-cuet-spot2-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU SPOT Round 2 scope →</Link>
            <Link href="/bhu-cuet-arts-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate official BHU BFA/BPA arts source archive →</Link>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
