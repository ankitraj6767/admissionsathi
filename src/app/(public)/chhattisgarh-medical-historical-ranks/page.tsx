import type {Metadata} from 'next';
import {PageHeader} from '@/components/shared/page-header';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {buildMetadata} from '@/lib/seo/metadata';
import {CgMedicalRows} from '@/components/predictors/cg-medical-round1-rows';
import {cgMedicalData} from '@/lib/cg-medical-round1-ranks';
import {CG_MEDICAL_PATH,CG_MEDICAL_SOURCE,CG_MEDICAL_PORTAL,CG_MEDICAL_COURSES,CG_MEDICAL_QUOTAS,CG_MEDICAL_CATEGORIES,CG_MEDICAL_SUBCATEGORIES,CG_MEDICAL_GENDERS,CG_MEDICAL_DEFAULT,parseCgMedicalFilters,queryCgMedicalRows} from '@/lib/cg-medical-round1-filters';
export const metadata:Metadata=buildMetadata({title:'Chhattisgarh 2026 NEET UG MBBS BDS Round 1 historical State Rank ranges',description:'Official CGDME Round-1 opening and closing State Ranks and associated NEET scores by exact institute, quota, category, subcategory and allotted gender. Not AIR or a forecast.',path:CG_MEDICAL_PATH});
const fmt=(n:number)=>n.toLocaleString('en-IN');
const select='mt-1 min-h-11 w-full rounded-xl border border-line bg-card px-3 text-sm font-medium text-ink focus-visible:ring-2 focus-visible:ring-navy-500';
export default async function CgMedicalHistoricalRanksPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const d=cgMedicalData,filters=parseCgMedicalFilters(await searchParams),scope=filters??CG_MEDICAL_DEFAULT;const rows=filters?queryCgMedicalRows(d.records,filters):null;
 return <>
  <PageHeader eyebrow="Official CGDME counselling evidence · Round-1 · 2026" title="Chhattisgarh medical & dental historical State Ranks" description="Published Round-1 opening and closing State Ranks and their NEET scores by exact course, quota, category, subcategory and allotted gender." breadcrumbs={[{label:'Home',href:'/'},{label:'Predictors',href:'/predictors'},{label:'Chhattisgarh historical State Ranks'}]}/>
  <div className="shell min-w-0 space-y-5 py-6">
   <section aria-label="Official historical evidence coverage" className="rounded-2xl border border-line bg-card p-4 shadow-card sm:p-6">
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">{[[d.courseRows.MBBS,'MBBS source records'],[d.courseRows.BDS,'BDS source records'],[d.institutionLabels,'Literal institute labels'],[d.sourcePages,'Reconciled source pages']].map(([value,label])=><div key={label} className="rounded-xl bg-muted p-3"><p className="text-xl font-extrabold text-ink">{fmt(Number(value))}</p><p className="mt-1 text-xs text-ink-soft">{label}</p></div>)}</div>
    <p className="mt-4 text-sm leading-relaxed text-ink-soft">The Directorate of Medical Education, Chhattisgarh publishes the official NEET UG (MBBS/BDS) 2026 Round-1 OR-CR report. All {fmt(d.sourceRows)} rows and their ten printed columns were independently reconciled. The literal quota labels are Govt. Quota ({d.quotaRows['Govt. Quota']} records), Management Quota ({d.quotaRows['Management Quota']}), NRI Quota ({d.quotaRows['NRI Quota']}) and Jain Minority Quota ({d.quotaRows['Jain Minority Quota']}). Both and Female are separate issuer gender labels; NO, EX, PH and FF are the printed subcategories. No personal eligibility rule is inferred from those labels.</p>
    <p className="mt-3 rounded-xl border border-amber-100 bg-amber-50 p-3 text-sm leading-relaxed text-amber-900"><strong>State Rank is not All India Rank (AIR).</strong> These opening and closing fields are explicitly labelled State Rank in the source, with separate NEET scores associated with those ranks. We do not convert between scores, State Ranks, AIR or other rank lists, and do not combine later rounds or other counselling authorities. Historical opening/closing values do not establish personal eligibility, admission probability, confirmed enrolment, live vacancies or future cutoffs.</p>
    <div className="mt-3 flex flex-wrap gap-x-4"><a href={CG_MEDICAL_PORTAL} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official CGDME document page ↗</a><a href={CG_MEDICAL_SOURCE} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">Official sixteen-page Round-1 OR-CR PDF ↗</a></div><p className="text-xs text-ink-soft">Reviewed {d.reviewedOn} (India) · exact issuer labels · no applicant records.</p>
   </section>
   <section aria-labelledby="cg-r1-scope" className="rounded-2xl border border-line bg-card p-4 sm:p-6">
    <h2 id="cg-r1-scope" className="text-lg font-extrabold text-ink">Select the exact Chhattisgarh source scope</h2><p className="mt-1 text-sm text-ink-soft">Do not combine different course, quota, category, subcategory or gender labels.</p>
    <form method="get" action={CG_MEDICAL_PATH} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
     <label className="text-sm font-bold text-ink">Course<select className={select} name="course" defaultValue={scope.course}>{CG_MEDICAL_COURSES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published quota<select className={select} name="quota" defaultValue={scope.quota}>{CG_MEDICAL_QUOTAS.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Allotted category<select className={select} name="category" defaultValue={scope.category}>{CG_MEDICAL_CATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Published subcategory<select className={select} name="subcategory" defaultValue={scope.subcategory}>{CG_MEDICAL_SUBCATEGORIES.map(x=><option key={x}>{x}</option>)}</select></label>
     <label className="text-sm font-bold text-ink">Allotted gender<select className={select} name="gender" defaultValue={scope.gender}>{CG_MEDICAL_GENDERS.map(x=><option key={x}>{x}</option>)}</select></label>
     <div className="flex flex-wrap items-end gap-2"><button type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Apply exact filters</button><Link href={CG_MEDICAL_PATH} className="inline-flex min-h-11 items-center rounded-xl border border-line px-4 text-sm font-bold text-navy-700">Reset filters</Link></div>
    </form>
   </section>
   <section aria-labelledby="cg-r1-records" className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 id="cg-r1-records" className="text-lg font-extrabold text-ink">Published Round-1 historical State Rank ranges</h2>
    {!rows?<p role="alert" className="mt-3 rounded-xl bg-amber-50 p-3 text-sm text-amber-900">An unrecognised or repeated filter was supplied. Choose only listed source values.</p>:rows.length===0?<p role="status" className="mt-3 rounded-xl bg-muted p-3 text-sm text-ink-soft">No published record in this exact source scope. This does not establish personal eligibility or available seats.</p>:<>
     <p role="status" className="my-3 text-sm text-ink-soft">{fmt(rows.length)} included exact-scope records, all shown.</p><CgMedicalRows key={JSON.stringify([scope.course,scope.quota,scope.category,scope.subcategory,scope.gender])} rows={rows} filter={{course:scope.course,quota:scope.quota,category:scope.category,subcategory:scope.subcategory,gender:scope.gender}}/>
    </>}
   </section>
   <aside className="rounded-2xl border border-line bg-card p-4 sm:p-6"><h2 className="font-extrabold text-ink">Other historical counselling sources</h2><p className="mt-2 text-sm text-ink-soft">Chhattisgarh State Rank is a separate rank list from NEET AIR and every other state source.</p><div className="mt-3 flex flex-wrap gap-x-4"><Link href="/neet-historical-ranks" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">NEET historical sources →</Link><Link href="/rank-evidence" className="inline-flex min-h-11 items-center text-sm font-bold text-navy-700 underline">All official rank evidence →</Link></div></aside>
  </div>
 </>;
}
