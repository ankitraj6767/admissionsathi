import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {DU_SPOT_SOURCE,DU_SPOT_COUNTS,DU_SPOT_OPTIONS,parseDuSpotFilters,queryDuSpotScores,duSpotHref} from '@/lib/du-cuet-spot-historical-scores';

export const metadata:Metadata=buildMetadata({title:'Delhi University CUET UG Spot Round historical scores | 2026',description:'Official DU Spot Round 2026 minimum allocation scores, exact college, programme and category. Historical evidence only.',path:'/du-cuet-spot-historical-scores'});
const fmt=(n:number)=>n.toLocaleString('en-IN');
export default async function DuSpotPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseDuSpotFilters(await searchParams), result=queryDuSpotScores(filters);
    return <>
        <PageHeader eyebrow="Official university allocation evidence" title="Delhi University CUET UG Spot Round scores" description="2026–27 · Spot Round of Allocation and Admissions · Minimum allocation score" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'DU Spot Round historical scores'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="scope">
                <h2 id="scope" className="text-lg font-extrabold text-ink">Verified historical scope</h2>
                <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[DU_SPOT_COUNTS.rows,'College/programme rows'],[DU_SPOT_COUNTS.colleges,'Literal college labels'],[DU_SPOT_COUNTS.programmes,'Literal programme labels'],[DU_SPOT_COUNTS.numeric,'Published category scores']].map(([n,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(n))}</p><p className="text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Source: University of Delhi Admission Branch, 27 August 2026, 35-page Spot Round minimum allocation score table. The issuer expressly describes the Spot Round as independent of earlier rounds and lists only programmes with seat allocations in this round. This evidence does not list all available programmes or imply current eligibility or availability.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">{fmt(DU_SPOT_COUNTS.blanks)} blank category cells are preserved as unlisted evidence. Blank does not mean zero, no seats or ineligibility. Scores differ by programme-specific basis, category and eligibility; no cross-round or national CUET rank/percentile conversion, admission likelihood, guarantee or 2027 forecast. No personal score input requested.</p>
                <a className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline" href={DU_SPOT_SOURCE.url} target="_blank" rel="noopener noreferrer">Official 35-page Spot Round PDF ↗</a>
                <p className="text-xs text-ink-soft">Reviewed 28 December 2026 (IST). All 14,406 logical source cells independently reconciled.</p>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="filters">
                <h2 id="filters" className="text-lg font-extrabold text-ink">Filter the exact source</h2>
                <form action="/du-cuet-spot-historical-scores" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {([['college','College label',DU_SPOT_OPTIONS.colleges],['programme','Exact programme',DU_SPOT_OPTIONS.programmes],['category','Category (listed score only)',DU_SPOT_OPTIONS.categories]] as const).map(([name,label,options])=><label className="min-w-0 text-sm font-bold text-ink" key={name}>{label}<select name={name} defaultValue={filters[name]} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-2 text-sm text-ink"><option value="">All listed</option>{options.map(o=><option key={o} value={o}>{o}</option>)}</select></label>)}
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button><Link href="/du-cuet-spot-historical-scores" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
                </form>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="du-spot-results">
                <h2 id="du-spot-results" tabIndex={-1} className="scroll-mt-3 text-lg font-extrabold text-ink focus-visible:outline-2 focus-visible:outline-navy-600">Spot Round minimum allocation scores</h2>
                {!result?<p role="alert" className="mt-3 text-sm font-semibold text-amber-900">Unrecognised or repeated filter. Choose an exact listed source value.</p>:result.total===0?<p role="status" className="mt-3 text-sm text-ink-soft">No listed source scores match these exact filters. This is not an eligibility conclusion.</p>:<>
                    <p role="status" className="my-3 text-sm text-ink-soft">{fmt(result.total)} matching rows · page {result.page} of {result.pageCount} · source order</p>
                    <div className="grid gap-2 sm:grid-cols-2">{result.rows.map(r=><article key={r.serial} className="min-w-0 rounded-xl border border-line p-3"><p className="text-xs font-bold text-ink-soft">Source PDF p.{r.sourcePage}, serial {r.serial}</p><p className="mt-1 break-words text-sm font-bold text-ink">{r.programme}</p><p className="mt-1 break-words text-xs text-ink-soft">{r.college}</p><dl className="mt-2 grid grid-cols-2 gap-2">{DU_SPOT_OPTIONS.categories.map((cat,i)=>(!filters.category||cat===filters.category)&&<div key={cat} className="min-w-0 rounded-lg bg-muted p-2"><dt className="break-words text-xs text-ink-soft">{cat}</dt><dd className="font-bold tabular-nums text-ink">{r.scores[i]??'Not listed'}</dd></div>)}</dl><a href={DU_SPOT_SOURCE.url+'#page='+r.sourcePage} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Source page ↗</a></article>)}</div>
                    {result.pageCount>1&&<nav aria-label="Source records pages" className="mt-4 flex items-center justify-between gap-2">{result.page>1?<Link href={duSpotHref(filters,result.page-1)+'#du-spot-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}<span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>{result.page<result.pageCount?<Link href={duSpotHref(filters,result.page+1)+'#du-spot-results'} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}</nav>}
                </>}
            </section>
            <Link href="/du-cuet-historical-scores" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Open separate DU Regular Round I source →</Link>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
