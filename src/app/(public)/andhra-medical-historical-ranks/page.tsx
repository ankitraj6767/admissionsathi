import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {AndhraMedicalRankRows} from '@/components/predictors/andhra-medical-rank-rows';
import {andhraMedicalData} from '@/lib/andhra-medical-ranks';
import {ANDHRA_MEDICAL_PATH,ANDHRA_MEDICAL_SOURCE,ANDHRA_MEDICAL_PORTAL,ANDHRA_MEDICAL_SCOPES,ANDHRA_MEDICAL_CATEGORIES,ANDHRA_MEDICAL_SCOPE_LABELS,ANDHRA_MEDICAL_DEFAULT,parseAndhraMedicalFilters,queryAndhraMedicalRows} from '@/lib/andhra-medical-rank-filters';
export const metadata:Metadata=buildMetadata({title:'Andhra Pradesh NEET UG 2025–26 MBBS CQ historical last ranks',description:'Official NTR UHS category, college and area-specific NEET UG 2025 MBBS Competent Authority Quota last ranks selected up to Phase-III, excluding special categories. Historical only.',path:ANDHRA_MEDICAL_PATH});
const fmt=(n:number)=>n.toLocaleString('en-IN');
const select='mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
export default async function AndhraMedicalHistoricalRanksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const d=andhraMedicalData,filters=parseAndhraMedicalFilters(await searchParams),scope=filters??ANDHRA_MEDICAL_DEFAULT;
 const rows=filters?queryAndhraMedicalRows(d.records,filters):null;
 return <>
  <PageHeader eyebrow="Official Andhra Pradesh counselling evidence · historical 2025–26" title="Andhra Pradesh MBBS CQ historical last ranks" description="Explore the NTR UHS published last ranks and NEET scores of students selected up to Phase-III, excluding special categories. No later-year predictions." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Andhra Pradesh historical last ranks'}]}/>
  <div className="shell min-w-0 space-y-5 py-6">
   <section aria-label="Official historical source coverage" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[d.rosterColleges,'Issuer roster colleges'],[d.collegeScopeRows,'Exact college-area source rows'],[d.counts.included,'Complete rank & score pairs'],[d.sourcePages,'Reconciled source pages']].map(([value,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(value))}</p><p className="mt-1 text-xs text-ink-soft">{label}</p></div>)}</div>
    <p className="mt-4 text-sm leading-relaxed text-ink-soft">Dr. NTR University of Health Sciences published this aggregate MBBS Competent Authority Quota 2025–26 report on 7 May 2026. Page 1 gives category-wise, college-wise and area-wise last ranks with NEET scores of students selected up to Phase-III, except special categories. Page 2 identifies the 37 college codes and exact names. The 39 college-area rows include 21 AU, 15 SVU and three distinct Siddhartha Medical College rows under SWI (printed SMCV- APUR, SMCV- AU and SMCV- SVU). Those three are separate source scopes, not three different colleges or assumed eligibility routes. Rank and score are distinct published fields; neither is derived from the other.</p>
    <div className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900"><h2 className="font-extrabold">Information only, not an admission forecast</h2><p className="mt-1">The source expressly states it cannot be assessed for 2026–27. This is a cumulative historical selection reference up to Phase-III, not a Phase-III-only cutoff, current seat availability, confirmed enrolment, admission probability, future cutoff or eligibility rule. We exclude {fmt(d.counts.collegeBlankExcluded)} blank college-category pairs and all three area summary rows ({fmt(d.counts.areaSummaryPairsExcluded)} complete pairs and {d.counts.areaSummaryBlankExcluded} blank), rather than assign area averages to colleges. All 504 category cells were independently reconciled. Special categories and other quotas are outside this report.</p></div>
    <div className="mt-3 flex flex-wrap gap-x-4"><a href={ANDHRA_MEDICAL_PORTAL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official admission notices ↗</a><a href={ANDHRA_MEDICAL_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official two-page report ↗</a></div><p className="text-xs text-ink-soft">Reviewed {d.reviewedOn} (India) · literal publisher codes · no candidate records.</p>
   </section>
   <section aria-labelledby="andhra-scope" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="andhra-scope" className="text-lg font-extrabold text-ink">Select the exact source area and category</h2><p className="mt-1 text-sm text-ink-soft">Choose the original report codes, without merging SC1/SC2/SC3, minority or the statewide institution scopes. The report does not establish personal eligibility.</p>
    <form action={ANDHRA_MEDICAL_PATH} method="get" className="mt-4 grid gap-3 md:grid-cols-2">
     <label className="text-sm font-bold text-ink">Source area / SMCV scope<select name="scope" className={select} defaultValue={scope.scope}>{ANDHRA_MEDICAL_SCOPES.map(x=><option key={x} value={x}>{ANDHRA_MEDICAL_SCOPE_LABELS[x]}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published category<select name="category" className={select} defaultValue={scope.category}>{ANDHRA_MEDICAL_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
     <div className="flex flex-wrap gap-2 md:col-span-2"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply exact filters</button><Link href={ANDHRA_MEDICAL_PATH} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
    </form>
   </section>
   <section aria-labelledby="andhra-published" className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 id="andhra-published" className="text-lg font-extrabold text-ink">Published historical college last-rank records</h2>
    {!rows?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">An unrecognised or repeated filter was supplied. Choose listed values to view records.</p>:rows.length===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No complete published pair in this exact scope. This does not establish eligibility or available seats.</p>:<>
     <p role="status" className="my-3 text-sm text-ink-soft">{fmt(rows.length)} included college records in this exact area/category, all shown.</p>
     <AndhraMedicalRankRows key={JSON.stringify([scope.scope,scope.category])} rows={rows} filter={{scope:scope.scope,category:scope.category}}/>
    </>}
   </section>
   <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold text-ink">Separate counselling evidence</h2><p className="mt-2 text-sm text-ink-soft">This Andhra Pradesh historical report cannot be pooled with MCC rounds or another state source.</p><div className="mt-3 flex flex-wrap gap-x-4"><Link href="/neet-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">NEET historical sources →</Link><Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link></div></aside>
  </div>
 </>;
}
