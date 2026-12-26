import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {IpuMbaRankPanel} from '@/components/predictors/ipu-mba-rank-panel';
import {IPU_MBA_ROUTE,IPU_MBA_ARCHIVE,IPU_MBA_EXAMS,IPU_MBA_CODES,IPU_MBA_COUNTS,IPU_MBA_REVIEWED,parseIpuMbaFilters,searchIpuMba,ipuMbaHref} from '@/lib/ipu-mba-historical-ranks';
type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
const description='Official GGSIPU MBA code 101 2026–27 Round 3 cutoff evidence: separate CAT, CMAT and university CET rank tables. Exact category and programme, no percentile conversion or admission probability.';
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{return buildMetadata({title:'GGSIPU MBA CAT, CMAT and CET historical rank cutoffs',description,path:IPU_MBA_ROUTE,noIndex:Object.keys(await searchParams).length>0});}
const field='mt-1 block min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink';
export default async function IpuMbaHistoricalRanksPage({searchParams}:Props){
    const f=parseIpuMbaFilters(await searchParams),result=searchIpuMba(f),d=result.document;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical admission evidence" title="GGSIPU MBA historical rank cutoffs" description={description} breadcrumbs={[{label:'Home',href:'/'},{label:'Historical ranks',href:'/historical-admission-ranks'},{label:'GGSIPU MBA'}]}/>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <section className="grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Reviewed MBA source scope">
                {[[IPU_MBA_COUNTS.numericPairs,'Printed min/max rank cells'],[IPU_MBA_COUNTS.sourceRows,'Programme rows across three routes'],[IPU_MBA_COUNTS.annotatedPairs,'Annotated cells, view only'],[IPU_MBA_COUNTS.blankCells,'Blank cells, no numerical cutoff']].map(([n,label])=><div key={label} className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card"><p className="text-2xl font-extrabold text-navy-800">{Number(n).toLocaleString('en-IN')}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>)}
            </section>
            <aside className="rounded-2xl border border-line bg-white p-4 text-sm leading-relaxed text-ink-soft">
                <strong className="text-ink">Historical GGSIPU, not IIM admission criteria.</strong> The issuer labels three separate MBA code 101 Round 3 cutoff reports CAT, CMAT and CET, listed 3 August 2026. Do not compare numeric rank values across these different lists. The reports do not identify every rank’s basis; no percentile, marks, eligibility, category mapping, current vacancy, or national AIR is inferred. Blank cells are omitted, never zero; annotated cells are view-only. Reviewed {IPU_MBA_REVIEWED} IST.
                <div className="mt-2 flex flex-wrap gap-4"><a href={IPU_MBA_ARCHIVE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Official GGSIPU cutoff archive</a><Link href="/cat-minimum-percentile-criteria" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Separate IIM CAT minimum percentile criteria</Link></div>
            </aside>
            <form action={IPU_MBA_ROUTE} method="get" role="search" aria-label="Filter GGSIPU MBA historical ranks" className="rounded-2xl border border-line bg-white p-4 shadow-card">
                <div className="grid gap-3 sm:grid-cols-3">
                    <label className="text-sm font-bold text-ink">Exact source exam route<select name="exam" defaultValue={f.exam} className={field}>{IPU_MBA_EXAMS.map(x=><option key={x}>{x}</option>)}</select></label>
                    <label className="text-sm font-bold text-ink">Exact printed category<select name="category" defaultValue={f.category} className={field}><option value="">All columns (view only)</option>{IPU_MBA_CODES.map(x=><option key={x}>{x}</option>)}</select></label>
                    <label className="text-sm font-bold text-ink">College, course or source serial<input name="q" defaultValue={f.q} maxLength={80} className={field}/></label>
                </div>
                <p className="mt-2 text-xs text-ink-soft">An unavailable category is cleared, never mapped to another category. Select an exact category for an optional same-list comparison.</p>
                <div className="mt-3 flex gap-3"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button><Link href={IPU_MBA_ROUTE} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Clear filters</Link></div>
            </form>
            <section className="rounded-2xl border border-line bg-muted p-4 text-sm text-ink-soft" aria-label="Selected official PDF"><h2 className="text-lg font-extrabold text-ink">{d.route} · MBA code 101 · Round 3 · 2026–27</h2><p className="mt-1">{d.sourceRows} printed programme rows, {d.numericPairs} populated cells, {d.annotatedPairs} annotated, {d.blankCells} blank. Printed categories: {d.columns.join(', ')}.</p><a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Read selected official PDF</a></section>
            <section aria-labelledby="ipu-mba-results"><h2 id="ipu-mba-results" className="text-xl font-extrabold text-ink">{result.total?result.start+'–'+result.end+' of '+result.total+' populated source cells':'No matching populated source cells'}</h2>
                {result.rows.length?<div className="mt-3"><IpuMbaRankPanel key={f.exam+'|'+f.category+'|'+f.q+'|'+result.page} rows={result.rows} category={f.category} exam={f.exam} sourceUrl={d.sourceUrl}/></div>:<p className="mt-3 rounded-xl bg-muted p-4 text-sm text-ink-soft">Try a different exact source route, category or programme. A blank source cell is not an admission decision.</p>}
                {result.pageCount>1&&<nav aria-label="MBA source result pages" className="mt-4 flex items-center gap-3">{result.page>1&&<Link className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-bold text-navy-700" href={ipuMbaHref(f,result.page-1)}>Previous</Link>}<p className="text-sm text-ink-soft">Page {result.page} of {result.pageCount}</p>{result.page<result.pageCount&&<Link className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 font-bold text-navy-700" href={ipuMbaHref(f,result.page+1)}>Next</Link>}</nav>}
            </section>
            <Link href="/historical-admission-ranks" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse other official historical rank source guides →</Link>
        </div>
    </>;
}
