import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {DuPgScoreRows} from '@/components/predictors/du-pg-score-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {DU_PG_PROGRAMMES} from '@/lib/du-pg-score-comparison';
import {DU_PG_COUNTS,DU_PG_CATEGORIES,DU_PG_DEPARTMENTS,DU_PG_SOURCE,DU_PG_CSAS,DU_PG_BOI,DU_PG_NTA_BULLETIN,parseDuPgFilters,queryDuPgScores,duPgScoresHref} from '@/lib/du-pg-2026-round1-scores';

export const metadata:Metadata=buildMetadata({
    title:'DU CUET PG Historical Allocation Scores | 2026 Round I',
    description:'Official two-year University of Delhi postgraduate Round I allocation scores for five reviewed CUET PG programme and paper scopes. Historical evidence, not a rank or admission forecast.',
    path:'/du-cuet-pg-historical-scores',
});
export default async function DuCuetPgHistoricalScoresPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseDuPgFilters(await searchParams);
    const result=filters.invalid?null:queryDuPgScores(filters);
    const selects=[{name:'programme',label:'Exact programme',values:DU_PG_PROGRAMMES.map(item=>item.label),selected:filters.programme},
        {name:'category',label:'Exact printed admission category',values:DU_PG_CATEGORIES,selected:filters.category},
        {name:'department',label:'Exact department / college / centre',values:DU_PG_DEPARTMENTS,selected:filters.department}];
    return <>
        <PageHeader eyebrow="Official postgraduate score evidence" title="DU CUET PG historical allocation scores" description="2026–27 two-year postgraduate admissions · Round I · Five independently reviewed programme / paper scopes"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'DU CUET PG scores'}]}/>
        <div className="shell space-y-5 py-6">
            <section aria-label="Reviewed source coverage" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[DU_PG_COUNTS.rows,'Selected exact source rows'],[DU_PG_COUNTS.programmes,'Reviewed programmes'],[DU_PG_COUNTS.categories,'Printed categories'],[DU_PG_COUNTS.departments,'Exact allocation-site labels']].map(([number,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{Number(number).toLocaleString('en-IN')}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">These are selected aggregate minimum allocation scores published by the University of Delhi in its official 2026–27 two-year PG Round I table. The five programme-to-paper references are taken from DU’s bulletin. The source keeps C1 and C2 separate; C2 merit is for students of the University of Delhi who meet the programme-specific rules. Social categories and source institution labels are reproduced literally. Admission requires separate qualification, eligibility, seat and tie-break checks.</p>
                <p className="mt-2 text-sm text-ink-soft">This explorer does not cover other postgraduate programmes, one-year PG, performance-based allocations, GAT-B or other score bases. Source serials are aggregate allocation records, not candidate identifiers.</p>
                <div className="mt-3 flex flex-wrap gap-3">
                    {[[DU_PG_SOURCE,'Official Round I score PDF'],[DU_PG_CSAS,'Official DU CSAS rules'],[DU_PG_BOI,'Official programme bulletin'],[DU_PG_NTA_BULLETIN,'Official 2026 CUET PG bulletin']].map(([url,label])=><a key={url} href={url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">{label} ↗</a>)}
                </div>
            </section>
            <section aria-labelledby="du-pg-filters" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 id="du-pg-filters" className="text-lg font-extrabold text-ink">Choose exact official scope</h2>
                <form action="/du-cuet-pg-historical-scores" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {selects.map(field=><label htmlFor={'du-pg-'+field.name} key={field.name} className="min-w-0 text-sm font-bold text-ink">{field.label}<select id={'du-pg-'+field.name} name={field.name} defaultValue={field.selected} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                        <option value="">All reviewed labels</option>{field.values.map(value=><option value={value} key={value}>{value}</option>)}</select></label>)}
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
                        <button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button>
                        <Link href="/du-cuet-pg-historical-scores" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link>
                    </div>
                </form>
            </section>
            <section aria-labelledby="du-pg-results" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 id="du-pg-results" className="text-lg font-extrabold text-ink">Historical allocation records</h2>
                {!result?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Unknown or repeated filters. Choose an exact reviewed label.</p>:result.total===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No reviewed records for this exact scope. This does not establish unavailable seats or ineligibility.</p>:<>
                    <p role="status" className="mb-4 mt-2 text-sm text-ink-soft">{result.total} matching source rows · page {result.page} of {result.pageCount}</p>
                    <DuPgScoreRows rows={result.rows} filters={filters} sourceTotal={result.total} sourceUrl={DU_PG_SOURCE} boiUrl={DU_PG_BOI}/>
                    {result.pageCount>1&&<nav aria-label="Historical score pages" className="mt-4 flex items-center justify-between gap-2">
                        {result.page>1?<Link href={duPgScoresHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}
                        <span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>
                        {result.page<result.pageCount?<Link href={duPgScoresHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}
                    </nav>}
                </>}
            </section>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
