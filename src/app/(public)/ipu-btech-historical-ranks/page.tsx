import type {Metadata} from 'next';
import {ArrowUpRight,Search} from 'lucide-react';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {IpuBtechRankPanel} from '@/components/predictors/ipu-btech-rank-panel';
import {IPU_BTECH_HISTORY_ROUTE,IPU_BTECH_ARCHIVE,IPU_BTECH_PROGRAMME_SOURCE,IPU_BTECH_REVIEWED,IPU_BTECH_COUNTS,IPU_BTECH_ROUNDS,IPU_BTECH_CATEGORY_CODES,parseIpuBtechFilters,ipuBtechHref,searchIpuBtech} from '@/lib/ipu-btech-historical-ranks';
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
const description='Official GGSIPU B.Tech code 131 cutoff reports for 2026–27, Round 2 and Round 3. Exact printed college, course, category, min/max ranks and literal source annotations; no admission prediction.';
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
    const supplied=await searchParams;
    return buildMetadata({title:'GGSIPU B.Tech 2026 historical admission rank cutoffs',description,path:IPU_BTECH_HISTORY_ROUTE,noIndex:Object.keys(supplied).length>0});
}
const input='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
export default async function IpuBtechHistoricalRanksPage({searchParams}:Props){
    const filters=parseIpuBtechFilters(await searchParams);
    const result=searchIpuBtech(filters),d=result.document;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical admission evidence" title="GGSIPU B.Tech historical rank cutoffs" description={description}
            breadcrumbs={[{label:'Home',href:'/'},{label:'Historical ranks',href:'/historical-admission-ranks'},{label:'GGSIPU B.Tech'}]}/>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <section aria-label="Reviewed GGSIPU source scope" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[[IPU_BTECH_COUNTS.numericPairs,'Published min/max rank cells'],[IPU_BTECH_COUNTS.sourceRows,'Printed programme rows across two rounds'],[IPU_BTECH_COUNTS.annotatedPairs,'Priority-annotated cells, view only'],[IPU_BTECH_COUNTS.missingCells,'Blank source cells, no numerical cutoff']].map(([n,label])=><div key={label} className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card">
                    <p className="text-2xl font-extrabold text-navy-800">{Number(n).toLocaleString('en-IN')}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p>
                </div>)}
            </section>
            <aside className="rounded-2xl border border-line bg-white p-4 text-sm leading-relaxed text-ink-soft shadow-card">
                <strong className="text-ink">GGSIPU historical source scope, distinct from JoSAA and JAC Delhi.</strong> University notice specifies JEE Main Paper I as the primary B.Tech (code 131) route, with CUET as a secondary route after exhausting the JEE list. These aggregate tables identify Round 2 and Round 3 (2026–27), but do not explicitly identify every printed rank’s basis. Do not assume a national AIR or category-rank conversion. Match the exact printed category and verified counselling rank list, not marks or percentile. Blank cells are omitted, never zero. The issuer prints priority/special-category annotations in {IPU_BTECH_COUNTS.annotatedPairs} cells; {IPU_BTECH_COUNTS.reversedAnnotatedPairs} have numerically reversed endpoints. These are kept exactly, not re-ordered or used for ordinary comparison. No current vacancy, eligibility or admission chance is inferred. Reviewed {IPU_BTECH_REVIEWED} IST.
                <div className="mt-2 flex flex-wrap gap-x-4">
                    <a href={IPU_BTECH_ARCHIVE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy-700 underline">Official GGSIPU cutoff archive <ArrowUpRight aria-hidden="true" className="h-4 w-4"/></a>
                    <a href={IPU_BTECH_PROGRAMME_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy-700 underline">Official B.Tech selection-route notice <ArrowUpRight aria-hidden="true" className="h-4 w-4"/></a>
                </div>
            </aside>
            <form action={IPU_BTECH_HISTORY_ROUTE} method="get" role="search" aria-label="Filter GGSIPU rank source" className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label htmlFor="ipu-round" className="text-sm font-bold text-ink">2026–27 counselling round<select id="ipu-round" name="round" defaultValue={filters.round} className={input}>{IPU_BTECH_ROUNDS.map(v=><option key={v} value={v}>Round {v}</option>)}</select></label>
                    <label htmlFor="ipu-category" className="text-sm font-bold text-ink">Exact printed category column<select id="ipu-category" name="category" defaultValue={filters.category} className={input}><option value="">All printed category columns (view only)</option>{IPU_BTECH_CATEGORY_CODES.map(v=><option key={v}>{v}</option>)}</select></label>
                    <label htmlFor="ipu-q" className="text-sm font-bold text-ink">College, course or source serial<input id="ipu-q" name="q" defaultValue={filters.q} maxLength={80} className={input} placeholder="e.g. Bhagwan Parshuram, CSE"/></label>
                </div>
                <label htmlFor="ipu-unannotated" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-ink"><input id="ipu-unannotated" type="checkbox" name="unannotated" value="1" defaultChecked={filters.unannotated} className="h-5 w-5"/>Only unannotated, numerically ordered cells</label>
                <p className="mt-1 text-xs text-ink-soft">Choose a category to compare matching rank numerically. An unavailable category for a selected round is cleared rather than mapped to another category. Printed columns are not inferred applicant identities.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2"><Search className="h-4 w-4" aria-hidden="true"/>Apply filters</button>
                    <Link href={IPU_BTECH_HISTORY_ROUTE} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Clear filters</Link>
                </div>
            </form>
            <section className="rounded-2xl border border-line bg-muted p-4 text-sm leading-relaxed text-ink-soft" aria-label="Selected source document">
                <h2 className="text-lg font-extrabold text-ink">B.Tech code 131 · Round {d.round} · 2026–27</h2>
                <p className="mt-1">Listed by issuer {d.listedOn}. {d.sourceRows} source programme rows, {d.cells} populated min/max cells, {d.annotatedCells} annotated cells, {d.missingCells} blank cells. Printed category columns: {d.columns.join(', ')}.</p>
                <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1 font-semibold text-navy-700 underline">Read selected official PDF <ArrowUpRight className="h-4 w-4 shrink-0" aria-hidden="true"/></a>
            </section>
            <section aria-labelledby="ipu-results">
                <h2 id="ipu-results" className="text-xl font-extrabold text-ink">{result.total?result.start+'–'+result.end+' of '+result.total+' populated source cells':'No matching populated source cells'}</h2>
                {result.rows.length?<div className="mt-3"><IpuBtechRankPanel key={d.id+'|'+filters.category+'|'+filters.q+'|'+filters.unannotated+'|'+result.page} rows={result.rows} category={filters.category} sourceUrl={d.sourceUrl}/></div>:<p className="mt-3 rounded-xl bg-muted p-4 text-sm text-ink-soft">Try a different category, college or course, or round. A missing printed rank is not an admission decision.</p>}
                {result.pageCount>1&&<nav aria-label="GGSIPU source result pages" className="mt-4 flex flex-wrap items-center gap-3">
                    {result.page>1&&<Link href={ipuBtechHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Previous</Link>}
                    <p className="text-sm text-ink-soft">Page {result.page} of {result.pageCount}</p>
                    {result.page<result.pageCount&&<Link href={ipuBtechHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Next</Link>}
                </nav>}
            </section>
            <Link href="/historical-admission-ranks" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse other official historical rank source guides →</Link>
        </div>
    </>;
}
