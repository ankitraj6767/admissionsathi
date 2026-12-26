import type {Metadata} from 'next';
import {ArrowUpRight,Search} from 'lucide-react';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {KarnatakaPgcetRankPanel} from '@/components/predictors/karnataka-pgcet-rank-panel';
import {KEA_PGCET_HISTORY_ROUTE,KEA_PGCET_COUNTS,KEA_PGCET_PORTAL,KEA_PGCET_REVIEWED,KEA_PGCET_ROUNDS,KEA_PGCET_PROGRAMMES,KEA_PGCET_SEATS,KEA_PGCET_SCOPE_LABEL,KEA_PGCET_ROUND_LABEL,KEA_PGCET_CATEGORY_CODES,parseKeaPgcetFilters,keaPgcetHref,searchKeaPgcet} from '@/lib/karnataka-pgcet-historical-ranks';

type Props={searchParams:Promise<Record<string,string|string[]|undefined>>};
const description='Official KEA Karnataka PGCET 2025 MBA and MCA cutoff rank matrices, first, second and final rounds, Rest of Karnataka and 371(j) Kalyana Karnataka seat scopes. Historical numerical comparison only.';
export async function generateMetadata({searchParams}:Props):Promise<Metadata>{
    const params=await searchParams;
    return buildMetadata({title:'Karnataka PGCET 2025 MBA/MCA historical rank cutoffs',description,path:KEA_PGCET_HISTORY_ROUTE,noIndex:Object.keys(params).length>0});
}
const control='mt-1 block min-h-11 w-full min-w-0 rounded-xl border border-line bg-white px-3 text-sm text-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-700';
export default async function KarnatakaPgcetHistoricalRanksPage({searchParams}:Props){
    const filters=parseKeaPgcetFilters(await searchParams);
    const result=searchKeaPgcet(filters);
    const d=result.document;
    return <>
        <PageHeader variant="directory" eyebrow="Official historical admission evidence" title="Karnataka PGCET MBA / MCA rank cutoffs" description={description}
            breadcrumbs={[{label:'Home',href:'/'},{label:'Historical ranks',href:'/historical-admission-ranks'},{label:'Karnataka PGCET'}]}/>
        <div className="shell min-w-0 space-y-5 py-6 md:py-8">
            <section aria-label="Reviewed source scope" className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {[[KEA_PGCET_COUNTS.numericCells,'Published numeric cutoff cells'],[KEA_PGCET_COUNTS.documents,'Official aggregate PDF sources'],[KEA_PGCET_COUNTS.collegeCodes,'Programme-specific KEA college codes'],[KEA_PGCET_COUNTS.missingCells,'Printed dashes, not numerical ranks']].map(([n,label])=><div key={label} className="min-w-0 rounded-2xl border border-line bg-white p-4 shadow-card">
                    <p className="text-2xl font-extrabold text-navy-800">{Number(n).toLocaleString('en-IN')}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p>
                </div>)}
            </section>
            <aside className="rounded-2xl border border-line bg-white p-4 text-sm leading-relaxed text-ink-soft shadow-card">
                <strong className="text-ink">Historical source scope, not an admission prediction.</strong> The official KEA 2025–26 MBA and MCA aggregate cutoff tables identify first, second and final allotment rounds and distinct Rest Of Karnataka and 371(j) Kalyana Karnataka seat types. Select the exact 2025 programme rank list, round, seat type and printed category. MBA and MCA ranks are not interchangeable. Dashes are unreported numeric cutoffs, not zero, seat availability or admission rejection. Final-round documents have much narrower numerical coverage. No current eligibility, seat availability, fees, marks-to-rank conversion or admission chance is inferred. College identifiers are programme-specific source codes, not unique institutions or canonical profiles. Reviewed {KEA_PGCET_REVIEWED} IST.
                <div className="mt-2 flex flex-wrap gap-x-4"><a href={KEA_PGCET_PORTAL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-1 font-semibold text-navy-700 underline">Official KEA PGCET 2025 portal <ArrowUpRight className="h-4 w-4" aria-hidden="true"/></a><Link href="/historical-admission-ranks" className="inline-flex min-h-11 items-center font-semibold text-navy-700 underline">Browse other source guides →</Link></div>
            </aside>
            <form action={KEA_PGCET_HISTORY_ROUTE} method="get" role="search" aria-label="Filter exact KEA cutoff table" className="rounded-2xl border border-line bg-white p-4 shadow-card sm:p-5">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    <label htmlFor="kea-programme" className="text-sm font-bold text-ink">Programme rank list<select id="kea-programme" name="programme" defaultValue={filters.programme} className={control}>{KEA_PGCET_PROGRAMMES.map(v=><option key={v} value={v}>{v.toUpperCase()}</option>)}</select></label>
                    <label htmlFor="kea-round" className="text-sm font-bold text-ink">Allotment round<select id="kea-round" name="round" defaultValue={filters.round} className={control}>{KEA_PGCET_ROUNDS.map(v=><option key={v} value={v}>{KEA_PGCET_ROUND_LABEL[v]}</option>)}</select></label>
                    <label htmlFor="kea-scope" className="text-sm font-bold text-ink">Printed seat type<select id="kea-scope" name="seat" defaultValue={filters.seat} className={control}>{KEA_PGCET_SEATS.map(v=><option key={v} value={v}>{KEA_PGCET_SCOPE_LABEL[v]}</option>)}</select></label>
                    <label htmlFor="kea-category" className="text-sm font-bold text-ink">Printed category<select id="kea-category" name="category" defaultValue={filters.category} className={control}><option value="">All printed columns (view only)</option>{KEA_PGCET_SEATS.map(v=><optgroup key={v} label={KEA_PGCET_SCOPE_LABEL[v]}>{KEA_PGCET_CATEGORY_CODES[v].map(c=><option key={c} value={c}>{c}</option>)}</optgroup>)}</select></label>
                    <label htmlFor="kea-q" className="text-sm font-bold text-ink">College name, code or programme<input id="kea-q" name="q" maxLength={80} defaultValue={filters.q} className={control} placeholder="e.g. B360, Mysore, Business Analytics"/></label>
                    <label htmlFor="kea-sort" className="text-sm font-bold text-ink">Sort selected category<select id="kea-sort" name="sort" defaultValue={filters.sort} className={control}><option value="source">Original source order</option><option value="rank-asc">Smallest cutoff rank first</option><option value="rank-desc">Largest cutoff rank first</option></select></label>
                </div>
                <label htmlFor="kea-missing" className="mt-3 inline-flex min-h-11 items-center gap-2 text-sm font-bold text-ink"><input id="kea-missing" name="missing" type="checkbox" value="1" defaultChecked={filters.missing} className="h-5 w-5"/>Show printed dashes in selected category</label>
                <p className="mt-1 text-xs text-ink-soft">A category code must belong to the selected seat type. Choose matching printed category to enable local rank comparison; the filter is not a personal eligibility determination. Sorting and hide/show dashes apply only to one selected category.</p>
                <div className="mt-3 flex flex-wrap gap-2">
                    <button type="submit" className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white focus-visible:outline-2 focus-visible:outline-offset-2"><Search className="h-4 w-4" aria-hidden="true"/>Apply filters</button>
                    <Link href={KEA_PGCET_HISTORY_ROUTE} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Clear filters</Link>
                </div>
            </form>
            <section className="rounded-2xl border border-line bg-muted p-4 text-sm leading-relaxed text-ink-soft" aria-label="Selected PDF source">
                <h2 className="text-lg font-extrabold text-ink">{d.programme} · {d.round} · {d.seatType}</h2>
                <p className="mt-1">Issuer PDF generated {d.generatedOn}; {d.pageCount} pages and {d.numericCells.toLocaleString('en-IN')} numeric cells across this entire document. {filters.category?<>Matching search rows with numeric value in <strong>{filters.category}</strong>: {result.numericMatches} of {result.matched} printed rows.</>:<>All exact printed category columns shown. Choose one category for historical numerical comparison.</>}</p>
                {d.numericCells===0&&<p className="mt-2 font-semibold text-amber-900">This issuer PDF prints no numerical cutoffs in any of its category cells. This is not evidence of zero seats or ineligibility.</p>}
                <a href={d.sourceUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-flex min-h-11 items-center gap-1 font-semibold text-navy-700 underline">Read selected official PDF <ArrowUpRight className="h-4 w-4" aria-hidden="true"/></a>
            </section>
            <section aria-labelledby="kea-results">
                <h2 id="kea-results" className="text-xl font-extrabold text-ink">{result.total?result.start+'–'+result.end+' of '+result.total+' printed programme rows':'No matching printed numerical rows'}</h2>
                {result.rows.length?<div className="mt-3"><KarnatakaPgcetRankPanel key={d.id+'|'+filters.category+'|'+filters.q+'|'+filters.missing+'|'+filters.sort+'|'+result.page} rows={result.rows} columns={d.columns} category={filters.category} categoryIndex={result.categoryIndex} programme={d.programme} sourceUrl={d.sourceUrl}/></div>:<p className="mt-3 rounded-xl bg-muted p-4 text-sm text-ink-soft">Try a different category, search or round, or include printed dashes. An absent numerical row is not a current admission decision.</p>}
                {result.pageCount>1&&<nav aria-label="KEA source result pages" className="mt-4 flex flex-wrap items-center gap-3">
                    {result.page>1&&<Link href={keaPgcetHref(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Previous</Link>}
                    <p className="text-sm text-ink-soft">Page {result.page} of {result.pageCount}</p>
                    {result.page<result.pageCount&&<Link href={keaPgcetHref(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Next</Link>}
                </nav>}
            </section>
        </div>
    </>;
}
