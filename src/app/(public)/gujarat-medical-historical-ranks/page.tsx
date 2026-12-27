import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {GujaratMedicalClosureRows} from '@/components/predictors/gujarat-medical-closure-rows';
import {buildMetadata} from '@/lib/seo/metadata';
import {gujaratMedicalData} from '@/lib/gujarat-medical-closure';
import {GUJARAT_MEDICAL_PATH,GUJARAT_MEDICAL_SOURCE,GUJARAT_MEDICAL_PORTAL,GUJARAT_MEDICAL_COURSES,GUJARAT_MEDICAL_QUOTAS,GUJARAT_MEDICAL_CATEGORIES,GUJARAT_MEDICAL_DEFAULT,parseGujaratMedicalFilters,queryGujaratMedicalRows,gujaratMedicalHref} from '@/lib/gujarat-medical-closure-filters';

export const metadata:Metadata=buildMetadata({title:'Gujarat NEET UG 2026 historical compiled medical closure ranks',description:'Official Gujarat institute-wise UG 2026–27 compiled historical last ranks, marks and percentile by exact course, quota and category.',path:GUJARAT_MEDICAL_PATH});
const fmt=(n:number)=>n.toLocaleString('en-IN');
const select='mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
export default async function GujaratMedicalHistoricalRanksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const filters=parseGujaratMedicalFilters(await searchParams);
 const scope=filters??GUJARAT_MEDICAL_DEFAULT;
 const d=gujaratMedicalData;
 const result=filters?queryGujaratMedicalRows(d.records,filters,filters.page):null;
 return <>
  <PageHeader eyebrow="Official Gujarat admission committee · historical compiled closure" title="Gujarat NEET UG 2026 historical last ranks" description="Explore the published Gujarat medical, dental, Ayurvedic and homeopathy closure table by literal course, quota and category. No future seat predictions." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Gujarat historical last ranks'}]}/>
  <div className="shell min-w-0 space-y-5 py-6">
   <section aria-label="Historical evidence scope" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">{[[d.sourceRows,'Institute-quota source rows'],[d.counts.published,'Complete NEET records'],[d.categoryCells,'Source category cells'],[d.sourcePages,'Reconciled PDF pages']].map(([value,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(value))}</p><p className="mt-1 text-xs text-ink-soft">{label}</p></div>)}</div>
    <p className="mt-4 text-sm leading-relaxed text-ink-soft">The Gujarat admission committee archive labels this report “Last Rank Institute Wise-2026-27”. Its 13-page compiled UG-2026 report contains separate MEDICAL ({d.sectionRows.MEDICAL} rows), DENTAL ({d.sectionRows.DENTAL}), AYURVEDIC ({d.sectionRows.AYURVEDIC}) and HOMEOPATHY ({d.sectionRows.HOMEOPATHY}) sections. These are institution-quota rows, not distinct colleges. We reconciled every printed numeric cell, using two independent PDF extraction methods. Only complete NEET percentile, score and rank triples are included, as printed, never computed from one another.</p>
    <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900"><strong>Deliberately excluded:</strong> {fmt(d.counts.converted)} converted-seat category cells marked 99999 in a merit column according to the issuer legend; {fmt(d.counts.blankOrZero)} blank/zero placeholders; {fmt(d.counts.meritOnly)} merit-only cells without a complete NEET triple. Gujarat general and category merit numbers are separate fields and are not used or converted. The compiled archive does not give a numbered round for this report. These historical values are not live vacancies, eligibility rules, an admission probability or a prediction.</p>
    <div className="mt-3 flex flex-wrap gap-x-4"><a href={GUJARAT_MEDICAL_PORTAL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official Gujarat archive ↗</a><a href={GUJARAT_MEDICAL_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official compiled closure PDF ↗</a></div>
    <p className="text-xs text-ink-soft">Reviewed {d.reviewedOn} (India). Source labels preserved; no candidate-level records.</p>
   </section>
   <section aria-labelledby="gujarat-scope" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="gujarat-scope" className="text-lg font-extrabold text-ink">Select exact Gujarat source scope</h2>
    <p className="mt-1 text-sm text-ink-soft">Quota and categories are shown as the source printed them. Do not substitute a different state’s or MCC’s category or rank list.</p>
    <form method="get" action={GUJARAT_MEDICAL_PATH} className="mt-4 grid gap-3 md:grid-cols-3">
     <label className="text-sm font-bold text-ink">Course section<select className={select} name="course" defaultValue={scope.course}>{GUJARAT_MEDICAL_COURSES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Quota code<select className={select} name="quota" defaultValue={scope.quota}>{GUJARAT_MEDICAL_QUOTAS.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Category code<select className={select} name="category" defaultValue={scope.category}>{GUJARAT_MEDICAL_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
     <div className="flex flex-wrap gap-2 md:col-span-3"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply exact filters</button><Link href={GUJARAT_MEDICAL_PATH} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
    </form>
   </section>
   <section aria-labelledby="gujarat-published" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="gujarat-published" className="text-lg font-extrabold text-ink">Published historical last-rank records</h2>
    {!result?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">Unrecognised or repeated filter. Choose one listed value for each field before comparing.</p>:result.total===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No complete NEET triple in this exact published scope. This does not mean no seats existed or that you are ineligible.</p>:<>
     <p role="status" className="my-3 text-sm text-ink-soft">{fmt(result.total)} included exact-scope records · page {result.page} of {result.pageCount}</p>
     <GujaratMedicalClosureRows key={JSON.stringify([scope.course,scope.quota,scope.category,result.page])} rows={result.rows} scope={{course:scope.course,quota:scope.quota,category:scope.category}} total={result.total} page={result.page} pageCount={result.pageCount}/>
     {result.pageCount>1&&<nav aria-label="Gujarat historical record pages" className="mt-4 flex items-center justify-between gap-3">{result.page>1?<Link href={gujaratMedicalHref(scope,result.page-1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">← Previous</Link>:<span/>}<span className="text-xs text-ink-soft">Page {result.page} of {result.pageCount}</span>{result.page<result.pageCount?<Link href={gujaratMedicalHref(scope,result.page+1)} className="inline-flex min-h-11 items-center rounded-xl border border-line px-3 text-sm font-bold text-navy-700">Next →</Link>:<span/>}</nav>}
    </>}
   </section>
   <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold text-ink">Other official historical sources</h2><p className="mt-2 text-sm text-ink-soft">Gujarat compiled closure values are separate from MCC rounds and other state counselling lists.</p><div className="mt-3 flex flex-wrap gap-x-4"><Link href="/gujarat-medical-historical-drift" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Compare exact 2025 and 2026 historical rank changes →</Link><Link href="/neet-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">NEET historical sources →</Link><Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link></div></aside>
  </div>
 </>;
}
