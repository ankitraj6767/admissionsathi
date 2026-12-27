import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {MccNeetUgRound2RankRows} from '@/components/predictors/mcc-neetug-round2-rank-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {MCC_UG_R2_SOURCE,MCC_UG_R2_INDEX,MCC_UG_R2_REVIEWED,MCC_UG_R2_STATUS,MCC_UG_R2_COUNTS,
    MCC_UG_R2_QUOTAS,MCC_UG_R2_PROGRAMMES,MCC_UG_R2_CATEGORIES,parseMccUgR2Filters,queryMccUgR2Rows,mccUgR2Href} from '@/lib/mcc-neetug-round2-ranks';

export const metadata:Metadata=buildMetadata({title:'NEET UG MCC 2026 final Round 2 fresh and upgraded historical ranks',description:'Observed fresh and upgraded Round 2 MCC NEET UG allotment groups; separately sourced, not current vacancies, eligibility or admission predictions.',path:'/neet-ug-mcc-round2-historical-ranks'});
const fmt=(n:number)=>n.toLocaleString('en-IN');

export default async function NeetUgMccRound2HistoricalRanksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
    const filters=parseMccUgR2Filters(await searchParams);
    const result=filters.invalid?null:queryMccUgR2Rows(filters);
    const scope=filters.quota&&filters.programme&&filters.category?{quota:filters.quota,programme:filters.programme,category:filters.category}:null;
    const counts=MCC_UG_R2_COUNTS,status=MCC_UG_R2_STATUS;
    return <>
        <PageHeader eyebrow="Official undergraduate counselling evidence · separate later round" title="NEET UG MCC final Round 2 historical ranks" description="2026 · plain fresh and upgraded allotments only · exact programme, allotted quota and allotted seat category" breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'MCC UG Round 2 evidence'}]}/>
        <div className="shell min-w-0 space-y-5 py-6">
            <section aria-label="Official result source coverage" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[[counts.allotments,'Included allotment records'],[counts.groups,'Exact rank groups'],[counts.institutionLabels,'Issuer institution labels'],[counts.programmeLabels,'Issuer programme labels']].map(([count,label])=><div key={label} className="min-w-0 rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(count))}</p><p className="mt-1 text-xs font-semibold text-ink-soft">{label}</p></div>)}
                </div>
                <p className="mt-4 text-sm leading-relaxed text-ink-soft">MCC’s final UG Round 2 result PDF contains both Round 1 and Round 2 columns. All {fmt(counts.sourceRecords)} source rank rows were independently reconciled. Only {fmt(status.freshAllotted)} plain “Fresh Allotted in 2nd Round” and {fmt(status.upgraded)} plain “Upgraded” rows with explicit current Round 2 quota, institution, programme and allotted category were included. No Round 1 fields, candidate categories or choices are displayed.</p>
                <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900">
                    <h2 className="font-extrabold">Records deliberately excluded from comparison</h2>
                    <ul className="mt-2 space-y-1">
                        <li>{fmt(status.retainedExcluded)} explicitly retained allotments (not a fresh or upgraded result).</li>
                        <li>{fmt(status.notAllottedExcluded)} “Not Allotted”, {fmt(status.didNotOptForUpgradationExcluded)} “Did not opt for Upgradation”, {fmt(status.didNotFillFreshChoicesExcluded)} “Did not fill up fresh choices”.</li>
                        <li>{fmt(status.freshNriPriorityExcluded+status.upgradedNriPriorityExcluded)} NRI-priority annotated results, including priority annotated rows in other quota labels; {fmt(status.freshCwRankExcluded)} CW secondary-rank annotated results. Overall rank alone cannot resolve these special priority scopes. No such special annotation or ordinary NRI/CW quota was included.</li>
                        <li>{fmt(status.allottedWithoutCurrentFieldsExcluded)} “Allotted” remarks with no explicit current Round 2 quota, institute, programme or allotted category. We do not infer that missing evidence from Round 1.</li>
                    </ul>
                </div>
                <p className="mt-3 text-sm leading-relaxed text-ink-soft">An observed first/last rank is not the complete eligibility range, a current cutoff, available seat, confirmed enrolment, admission probability or recommendation. Quota and allotted-category eligibility rules still apply. Reserved and minority quota labels are literal, not a determination of applicant eligibility. Exact issuer labels are not deduplicated national college identities. Other counselling rounds and state rank lists remain separate.</p>
                <div className="mt-3 flex flex-wrap gap-x-4">
                    <a href={MCC_UG_R2_INDEX} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official final Round 2 notice ↗</a>
                    <a href={MCC_UG_R2_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Full official {fmt(counts.sourcePages)}-page PDF ↗</a>
                </div>
                <p className="text-xs text-ink-soft">Reviewed {MCC_UG_R2_REVIEWED} IST · final source, not the provisional result.</p>
            </section>
            <section aria-labelledby="mcc-ug-r2-filter-title" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 id="mcc-ug-r2-filter-title" className="text-lg font-extrabold text-ink">Filter exact included Round 2 groups</h2>
                {filters.institution&&!filters.invalid?<div className="mt-3 rounded-xl border border-navy-100 bg-navy-50 p-3">
                    <p className="text-xs font-bold uppercase tracking-wide text-navy-700">Exact source institution filter</p>
                    <p className="mt-1 break-words text-sm font-semibold text-ink [overflow-wrap:anywhere]">{filters.institution}</p>
                    <p className="mt-1 text-xs text-ink-soft">Only this literal issuer institution label is included. No other campus or similarly named college is substituted.</p>
                    <Link href={mccUgR2Href({...filters,institution:''},1)} className="mt-1 inline-flex min-h-11 items-center text-xs font-bold text-navy-700 underline">Clear exact institution filter</Link>
                </div>:null}
                <form action="/neet-ug-mcc-round2-historical-ranks" method="get" className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    {filters.institution&&!filters.invalid?<input type="hidden" name="institution" value={filters.institution}/>:null}
                    <label className="min-w-0 text-sm font-bold text-ink">Search source institution name
                        <input name="q" defaultValue={filters.q} maxLength={80} placeholder="e.g. Madras Medical College" className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500"/>
                    </label>
                    <label className="min-w-0 text-sm font-bold text-ink">Exact programme
                        <select name="programme" defaultValue={filters.programme} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All source programmes</option>{MCC_UG_R2_PROGRAMMES.map(programme=><option key={programme} value={programme}>{programme}</option>)}
                        </select>
                    </label>
                    <div className="min-w-0">
                        <label className="block min-w-0 text-sm font-bold text-ink">Allotted quota
                            <select name="quota" defaultValue={filters.quota} aria-describedby={filters.quota&&!filters.invalid?'mcc-ug-r2-applied-quota':undefined} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                                <option value="">All source quotas</option>{MCC_UG_R2_QUOTAS.map(quota=><option key={quota} value={quota}>{quota}</option>)}
                            </select>
                        </label>
                        {filters.quota&&!filters.invalid?<p id="mcc-ug-r2-applied-quota" className="mt-1 text-xs leading-relaxed text-ink-soft [overflow-wrap:anywhere]"><strong>Applied quota:</strong> {filters.quota}</p>:null}
                    </div>
                    <label className="min-w-0 text-sm font-bold text-ink">Allotted seat category
                        <select name="category" defaultValue={filters.category} className="mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-2 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500">
                            <option value="">All source categories</option>{MCC_UG_R2_CATEGORIES.map(category=><option key={category} value={category}>{category}</option>)}
                        </select>
                    </label>
                    <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-4">
                        <button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply filters</button>
                        <Link href="/neet-ug-mcc-round2-historical-ranks" className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link>
                    </div>
                </form>
            </section>
            <section aria-labelledby="mcc-ug-r2-groups" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 id="mcc-ug-r2-groups" className="text-lg font-extrabold text-ink">Observed fresh and upgraded allotment rank ranges</h2>
                {!result?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm font-semibold text-amber-900">An unrecognised or repeated filter was supplied. Reset or choose a listed value.</p>:result.total===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No included source group matches these filters. This does not describe vacancies or eligibility.</p>:<>
                    <p role="status" className="my-3 text-sm text-ink-soft">{fmt(result.total)} matching groups · page {result.page} of {result.pageCount}</p>
                    <MccNeetUgRound2RankRows key={JSON.stringify([filters.institution,filters.quota,filters.programme,filters.category,filters.q])} rows={result.rows} scope={scope} sourceUrl={MCC_UG_R2_SOURCE} pageInfo={{total:result.total,page:result.page,pageCount:result.pageCount,search:filters.q,institution:filters.institution}}/>
                    {result.pageCount>1?<nav aria-label="Round 2 group pages" className="mt-4 flex items-center justify-between gap-3">
                        {result.page>1?<Link href={mccUgR2Href(filters,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}
                        <span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>
                        {result.page<result.pageCount?<Link href={mccUgR2Href(filters,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}
                    </nav>:null}
                </>}
            </section>
            <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6">
                <h2 className="font-extrabold text-ink">Separate counselling evidence</h2>
                <p className="mt-2 text-sm text-ink-soft">Round 1, Round 2 and second special stray use distinct observed cohorts; no retained Round 1 data are assigned to Round 2. Do not pool these ranges or infer a future admission probability.</p>
                <div className="mt-3 flex flex-wrap gap-x-4">
                    <Link href="/neet-ug-mcc-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">2026 final Round 1 evidence →</Link>
                    <Link href="/neet-ug-mcc-second-special-stray-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Separate second special stray MBBS evidence →</Link>
                    <Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link>
                </div>
            </aside>
        </div>
    </>;
}
