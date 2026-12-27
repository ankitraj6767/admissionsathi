import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {MccNeetPgRankRows} from '@/components/predictors/mcc-neetpg-rank-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {MCC_PG_SOURCE,MCC_PG_SOURCE_INDEX,MCC_PG_REVIEWED,MCC_PG_COUNTS,
    MCC_PG_QUOTAS,MCC_PG_PROGRAMMES,MCC_PG_CATEGORIES,parseMccPgFilters,queryMccPgRows,mccPgHref} from '@/lib/mcc-neetpg-round1-ranks';

export const metadata:Metadata=buildMetadata({
    title:'NEET PG MCC Historical Allotment Ranks | 2026 Final Round 1',
    description:'Explore MCC final NEET PG 2026 Round 1 observed allotment rank ranges by exact institution, programme, allotted quota and allotted seat category. Historical evidence, not a prediction or admission guarantee.',
    path:'/neet-pg-mcc-historical-ranks',
});
const fmt=(n:number)=>n.toLocaleString('en-IN');

export default async function NeetPgMccHistoricalRanksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseMccPgFilters(await searchParams);
    const result=filters.invalid?null:queryMccPgRows(filters);
    const comparable=!!filters.quota&&!!filters.programme&&!!filters.category;
    return <>
        <PageHeader eyebrow="Official postgraduate medical counselling evidence" title="NEET PG MCC historical allotment ranks"
            description="2026 · MCC final Round 1 · Observed allotted rank ranges for exact programme, allotted quota and seat category"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'NEET PG MCC historical ranks'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-label="Official final allotment source coverage">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[MCC_PG_COUNTS.allotments,'Observed allotment records'],[MCC_PG_COUNTS.groups,'Exact aggregate rank groups'],[MCC_PG_COUNTS.institutionLabels,'Issuer institution labels'],[MCC_PG_COUNTS.programmeLabels,'Issuer programme labels']].map(([count,label])=><div key={label} className="rounded-xl bg-muted p-3">
                        <p className="text-xl font-extrabold text-ink">{fmt(Number(count))}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p>
                    </div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Medical Counselling Committee’s published final Round 1 result dated 24 October 2026. We aggregate the first and last observed rank among records explicitly marked Allotted, grouped by exact source institute, course, allotted quota and allotted seat category. The issuer’s “Rank” column is preserved, not converted into a state merit or category rank. Individual records and candidate categories are not displayed.</p>
                <p className="mt-2 text-sm leading-relaxed text-ink-soft">An observed first or last allotted rank is not the same as the complete admission eligibility range. Do not infer available seats, actual enrolment, current cutoff, admission probability or an offer. Later rounds and state counselling have separate evidence. Institution and programme labels are issuer labels, not deduplicated national identities.</p>
                <div className="mt-2 flex flex-wrap gap-x-4">
                    <a href={MCC_PG_SOURCE_INDEX} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official MCC result notice ↗</a>
                    <a href={MCC_PG_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Full official {fmt(MCC_PG_COUNTS.sourcePages)}-page source PDF ↗</a>
                </div>
                <p className="text-xs text-ink-soft">Reviewed {MCC_PG_REVIEWED} IST · {fmt(MCC_PG_COUNTS.sourceRecords)} source serials checked.</p>
            </section>

            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="mcc-pg-filter-title">
                <h2 id="mcc-pg-filter-title" className="text-lg font-extrabold text-ink">Filter exact historical allotment groups</h2>
                {filters.institution&&!filters.invalid?<div className="mt-3 rounded-xl border border-navy-100 bg-navy-50 p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Exact source institution filter</p>
                    <p className="mt-1 break-words text-sm font-semibold text-ink [overflow-wrap:anywhere]">{filters.institution}</p>
                    <p className="mt-1 text-xs text-ink-soft">Only this literal issuer institution label is included. No other campus or similarly named college is substituted.</p>
                    <Link href={mccPgHref({...filters,institution:''},1)} className="mt-1 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Clear exact institution filter</Link>
                </div>:null}
                <form action="/neet-pg-mcc-historical-ranks" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {filters.institution&&!filters.invalid?<input type="hidden" name="institution" value={filters.institution}/>:null}
                    <label htmlFor="mcc-pg-search" className="min-w-0 text-sm font-bold text-ink">Search source institution name
                        <input id="mcc-pg-search" name="q" defaultValue={filters.q} maxLength={80} placeholder="e.g. Madras Medical College" className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
                    </label>
                    <label htmlFor="mcc-pg-programme" className="min-w-0 text-sm font-bold text-ink">Exact programme
                        <select id="mcc-pg-programme" name="programme" defaultValue={filters.programme} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All source programmes</option>
                            {MCC_PG_PROGRAMMES.map(programme=><option key={programme} value={programme}>{programme}</option>)}
                        </select>
                    </label>
                    <label htmlFor="mcc-pg-quota" className="min-w-0 text-sm font-bold text-ink">Allotted quota
                        <select id="mcc-pg-quota" name="quota" defaultValue={filters.quota} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All source quotas</option>{MCC_PG_QUOTAS.map(quota=><option key={quota} value={quota}>{quota}</option>)}
                        </select>
                    </label>
                    <label htmlFor="mcc-pg-category" className="min-w-0 text-sm font-bold text-ink">Allotted seat category
                        <select id="mcc-pg-category" name="category" defaultValue={filters.category} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All allotted categories</option>{MCC_PG_CATEGORIES.map(category=><option key={category} value={category}>{category}</option>)}
                        </select>
                    </label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
                        <button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button>
                        <Link href="/neet-pg-mcc-historical-ranks" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link>
                    </div>
                </form>
            </section>

            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="mcc-pg-records-heading">
                <h2 id="mcc-pg-records-heading" className="text-lg font-extrabold text-ink">Observed Round 1 allotted rank ranges</h2>
                {!result?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">An unrecognised or repeated filter was supplied. Reset or choose a listed value.</p>:
                    result.total===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No source group matches those filters. Try different exact programme, quota or category selections, or a shorter institution search.</p>:<>
                        <p role="status" className="mb-4 mt-2 text-sm text-ink-soft">{fmt(result.total)} matching groups · page {result.page} of {result.pageCount}</p>
                        <MccNeetPgRankRows key={JSON.stringify([filters.institution,filters.quota,filters.programme,filters.category])} rows={result.rows} scope={comparable?{quota:filters.quota,programme:filters.programme,category:filters.category}:null} sourceUrl={MCC_PG_SOURCE} pageInfo={{total:result.total,page:result.page,pageCount:result.pageCount,search:filters.q}}/>
                        {result.pageCount>1&&<nav aria-label="Historical rank group pages" className="mt-4 flex items-center justify-between gap-3">
                            {result.page>1?<Link href={mccPgHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}
                            <span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>
                            {result.page<result.pageCount?<Link href={mccPgHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}
                        </nav>}
                    </>}
            </section>
            <Link href="/neet-pg-mcc-round2-historical-ranks" className="mr-4 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Separate MCC PG Round 2 fresh and upgraded evidence →</Link>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
