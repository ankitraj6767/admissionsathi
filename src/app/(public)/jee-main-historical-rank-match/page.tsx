import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {JeeMainRankMatchRows} from '@/components/predictors/jee-main-rank-match-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {JEE_MAIN_ORCR_SOURCE,JEE_MAIN_ORCR_PORTAL,JEE_MAIN_COUNTS,JEE_MAIN_OPTIONS,parseJeeFilters,queryJeeMainRows,jeeMainHref} from '@/lib/jee-main-round5-ranks';
export const metadata:Metadata=buildMetadata({
    title:'JEE Main Historical College Rank Match | JoSAA 2026 Round 5',
    description:'Compare compatible JEE Main rank lists with exact official JoSAA 2026 Round 5 NIT, IIIT and GFTI opening and closing rank pairs. No percentile-to-rank conversion or admission probability.',
    path:'/jee-main-historical-rank-match',
});
const fmt=(n:number)=>n.toLocaleString('en-IN');

export default async function JeeMainRankMatchPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseJeeFilters(await searchParams);
    const result=filters.invalid?null:queryJeeMainRows(filters);
    const selects=[
        {name:'scope',label:'Official institution type',values:JEE_MAIN_OPTIONS.scopes,selected:filters.scope,empty:'All reviewed types'},
        {name:'programme',label:'Exact published programme',values:JEE_MAIN_OPTIONS.programmes,selected:filters.programme,empty:'All reviewed programmes'},
        {name:'institute',label:'Exact institute',values:JEE_MAIN_OPTIONS.institutes,selected:filters.institute,empty:'All reviewed institutions'},
        {name:'quota',label:'Published quota code',values:JEE_MAIN_OPTIONS.quotas,selected:filters.quota,empty:'All published quota codes'},
        {name:'seatType',label:'Official seat type',values:JEE_MAIN_OPTIONS.seatTypes,selected:filters.seatType,empty:'All seat types'},
        {name:'genderPool',label:'Official seat pool',values:JEE_MAIN_OPTIONS.genderPools,selected:filters.genderPool,empty:'All seat pools'},
    ];
    return <>
        <PageHeader eyebrow="Source-first JEE Main rank matching" title="JEE Main historical college rank match"
            description="JoSAA 2026, Round 5 · Exact NIT, IIIT and GFTI opening/closing rank pairs · Confirm your scorecard rank list and allocation scope"
            breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'JEE Main historical rank match'}]}/>
        <div className="shell space-y-5 py-6">
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-label="Source scope">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[JEE_MAIN_COUNTS.rows,'Reviewed rank pairs'],[JEE_MAIN_COUNTS.institutes,'Selected institution labels'],[JEE_MAIN_COUNTS.programmes,'Selected programme labels'],[5,'Exact counselling round']].map(([count,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(count))}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">Official reviewed JoSAA Round 5 NIT, IIIT and GFTI extracts: {fmt(JEE_MAIN_COUNTS.nit)} NIT rows, {fmt(JEE_MAIN_COUNTS.iiit)} IIIT rows, {fmt(JEE_MAIN_COUNTS.gfti)} GFTI rows. This is selected source coverage, not all JoSAA programmes. OPEN uses the Common Rank List; reserved categories use their exact category rank; PwD seat types use their exact PwD category rank. A percentile, raw mark, state rank or unrelated category rank is not interchangeable.</p>
                <p className="mt-2 text-sm text-ink-soft">AI means All India, HS Home State and OS Other State. Source special quota codes are retained, never inferred from a candidate’s location. Select one institution and check the official quota rules before personal rank comparison for any non-AI quota. Published Gender-Neutral and Female-only pools are seat-pool labels, not inferred identity or eligibility.</p>
                <aside className="mt-4 rounded-xl border border-line bg-muted p-3"><h3 className="text-sm font-extrabold text-ink">Separate counselling archive</h3><p className="mt-1 text-xs leading-relaxed text-ink-soft">JAC Chandigarh publishes its own B.Tech and B.Arch round, programme, quota and category rank strings. These are not interchangeable with JoSAA rank lists or the personal rank matching below.</p><Link href="/jac-chandigarh-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Explore JAC Chandigarh historical ranks →</Link></aside>
                <a href={JEE_MAIN_ORCR_PORTAL} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center font-bold text-navy-700 underline">Official opening/closing rank portal ↗</a>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="jee-filters">
                <h2 id="jee-filters" className="text-lg font-extrabold text-ink">Choose exact source filters</h2>
                <form action="/jee-main-historical-rank-match" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {selects.map(field=><label key={field.name} htmlFor={'jee-main-'+field.name} className="min-w-0 text-sm font-bold text-ink">{field.label}
                        <select id={'jee-main-'+field.name} name={field.name} defaultValue={field.selected} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">{field.empty}</option>{field.values.map(value=><option key={value} value={value}>{value}</option>)}
                        </select></label>)}
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-3">
                        <button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button>
                        <Link href="/jee-main-historical-rank-match" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link>
                    </div>
                </form>
            </section>
            <section className="rounded-2xl border border-line bg-card p-4 sm:p-6" aria-labelledby="jee-records">
                <h2 id="jee-records" className="text-lg font-extrabold text-ink">Historical rank records</h2>
                {!result?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">Unknown, repeated or unsupported round/filter. This source covers 2026 Round 5 only; choose reviewed filters.</p>:
                    result.total===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No reviewed source rows for this exact scope. Absence does not mean no seats or your ineligibility.</p>:<>
                        <p role="status" className="mb-4 mt-2 text-sm text-ink-soft">{fmt(result.total)} matching source rank pairs · page {result.page} of {result.pageCount}</p>
                        <JeeMainRankMatchRows key={[filters.scope,filters.programme,filters.quota,filters.seatType,filters.genderPool,filters.institute].join('|')} rows={result.rows} filters={filters} sourceUrl={JEE_MAIN_ORCR_SOURCE} sourceTotal={result.total}/>
                        {result.pageCount>1&&<nav aria-label="Historical source rank pages" className="mt-4 flex items-center justify-between gap-3">
                            {result.page>1?<Link href={jeeMainHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}
                            <span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>
                            {result.page<result.pageCount?<Link href={jeeMainHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}
                        </nav>}
                    </>}
            </section>
            <Link href="/rank-evidence" className="inline-flex min-h-11 items-center font-bold text-navy-700 underline">Back to official rank and score evidence →</Link>
        </div>
    </>;
}
