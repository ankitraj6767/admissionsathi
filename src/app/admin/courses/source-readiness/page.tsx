import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {AdminPageHeader} from '@/components/admin/admin-page-header';
import {SectionCard} from '@/components/shared/content-blocks';
import {requirePermissionPage} from '@/lib/auth/session';
import {can} from '@/lib/auth/rbac';
import {getCourseSourceReadinessSummary} from '@/lib/admin/course-source-readiness-summary';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Course source readiness',robots:{index:false,follow:false}};
const number=(n:number)=>n.toLocaleString('en-IN');
const link='inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';
const fieldLabels:Record<string,{label:string;detail:string}>={
 category:{label:'Category reference',detail:'One exact active canonical CourseCategory with an actual scalar ObjectId, not a source label or synthetic ID.'},
 categoryName:{label:'Category name',detail:'Exact name of the resolved active category; taxonomy disciplines cannot be silently substituted.'},
 durationMonths:{label:'Actual duration in months',detail:'Specific current programme evidence, including precise duration basis; a printed minimum is not the actual duration.'},
 durationLabel:{label:'Actual duration label',detail:'Exact evidence-backed programme duration label, not a guessed or copied historical minimum.'},
 slug:{label:'Canonical identity and slug',detail:'Reviewed qualification identity, protected all-status name/alias and prior-slug reconciliation, then exact canonical slug.'},
};
export default async function CourseSourceReadinessPage(){
 const actor=await requirePermissionPage('course.read');
 if(!can(actor,'course.manage'))redirect('/403');
 const summary=getCourseSourceReadinessSummary();
 return <div className="mx-auto max-w-[1300px] space-y-4">
  <AdminPageHeader title="Course source readiness" icon="BookOpenCheck" description="Read-only summary of fixed official source nomenclature checks. This is not a live course catalogue, importer or publication approval." breadcrumbs={[{label:'Courses',href:'/admin/courses'},{label:'Source readiness'}]} actions={<Link href="/admin/courses" className={link}>Back to courses</Link>}/>
  <SectionCard title="Offline source evidence, not live records" icon="ShieldCheck">
   <p className="text-sm leading-relaxed text-ink-soft">This packaged report summarizes actual disconnected Course schema checks against three independently pinned source snapshots. No live Course or CourseCategory records are queried here. Source nomenclature, a specified degree or a historical printed edition is not proof that an institution offers a current programme.</p>
   {!summary?<p role="status" className="mt-3 rounded-xl border border-line bg-page p-3 text-sm">Exact reviewed report unavailable. No readiness counts inferred.</p>:<dl className="mt-3 grid gap-3 sm:grid-cols-3">
    <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">Partial source shapes checked</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums">{number(summary.shapes)}</dd></div>
    <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">Complete canonical shapes in this offline check</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums">{number(summary.completeOfflineShapes)}<span className="block text-xs font-normal text-ink-soft">Not a count of live courses.</span></dd></div>
    <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">Exact source levels needing schema review</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums">{number(summary.unsupportedPostDiploma+summary.unsupportedPostPhd)}</dd></div>
   </dl>}
  </SectionCard>
  {summary?<><SectionCard title="Three distinct evidence scopes" icon="BookOpenCheck">
   <div className="grid gap-3 lg:grid-cols-3">
    <article className="rounded-xl border border-line bg-white p-3"><h3 className="font-extrabold text-navy-900">AICTE technical nomenclature</h3><p className="mt-2 text-xl font-extrabold">{number(summary.technical)} level-qualified source references</p><p className="mt-1 text-sm text-ink-soft">{number(summary.technicalTitleStrings)} normalized title strings. Selected 2024–27 engineering and technology naming tables, not current institutional courses.</p>
     <dl className="mt-2 text-xs space-y-1">{[['Diploma',summary.technicalSections['11.1']],['Post Diploma',summary.technicalSections['11.2']],['Undergraduate',summary.technicalSections['11.3']],['Postgraduate degree',summary.technicalSections['11.6']]].map(([label,count])=><div key={label} className="flex justify-between gap-2"><dt>{label}</dt><dd className="font-bold tabular-nums">{number(Number(count))}</dd></div>)}</dl>
     <p className="mt-2 text-xs text-ink-soft">{number(summary.technicalCrossSectionTitleCount)} titles repeated across sections ({number(summary.technicalCrossSectionRows)} rows); {number(summary.technicalPunctuationGroups)} same-section groups collide if punctuation/spacing is removed. Preserve distinct source labels for review.</p>
     <Link className={link+' mt-3'} href="/official-technical-course-nomenclature">Technical source catalogue</Link>
    </article>
    <article className="rounded-xl border border-line bg-white p-3"><h3 className="font-extrabold text-navy-900">UGC / NCAHP specified degrees</h3><p className="mt-2 text-xl font-extrabold">{number(summary.allied)} 2026 Gazette rows</p><p className="mt-1 text-sm text-ink-soft">{number(summary.alliedLevels['BACHELOR’S'])} bachelor and {number(summary.alliedLevels['MASTER’S'])} master labels. Regulatory minimum duration is not actual programme length, admission or eligibility.</p>
     <dl className="mt-2 text-xs space-y-1">{Object.entries(summary.alliedMinimumYears).map(([years,count])=><div key={years} className="flex justify-between gap-2"><dt>Printed minimum {years} years</dt><dd className="font-bold tabular-nums">{number(count)}</dd></div>)}</dl>
     <Link className={link+' mt-3'} href="/official-allied-health-degree-nomenclature">Allied-health source catalogue</Link>
    </article>
    <article className="rounded-xl border border-line bg-white p-3"><h3 className="font-extrabold text-navy-900">Historical UGC degree nomenclature</h3><p className="mt-2 text-xl font-extrabold">{number(summary.historicalSerials)} historical Gazette serials</p><p className="mt-1 text-sm text-ink-soft">{number(summary.historicalEditions)} printed edition rows, including {number(summary.historicalRevisedSerials)} revised serials. Historical title and minimum-duration evidence (2014–2022), not current consolidated course approvals.</p>
     <Link className={link+' mt-3'} href="/official-historical-degree-nomenclature">Historical source catalogue</Link>
    </article>
   </div>
  </SectionCard>
  <SectionCard title="Unresolved canonical Course requirements" icon="Database">
   <p className="text-sm text-ink-soft">All {number(summary.shapes)} partial source shapes lacked these mandatory fields. No identities were completed, no references were invented, and no course was created.</p>
   <ul className="mt-3 grid gap-2 md:grid-cols-2">{summary.mandatoryUnresolved.map(field=><li key={field} className="rounded-xl border border-line bg-page p-3"><h3 className="font-bold">{fieldLabels[field]?.label??field}</h3><p className="text-sm mt-1 text-ink-soft">{fieldLabels[field]?.detail}</p></li>)}</ul>
   <div className="mt-3 rounded-xl border border-line bg-page p-3">
    <h3 className="font-bold">Exact level requires review for {number(summary.unsupportedPostDiploma+summary.unsupportedPostPhd)} shapes</h3>
    <ul className="mt-1 list-disc pl-5 text-sm text-ink-soft"><li>{number(summary.unsupportedPostDiploma)} AICTE Post Diploma source labels: not equivalent to Diploma by default.</li><li>{number(summary.unsupportedPostPhd)} historical Post PhD Doctor of Law edition: not equivalent to Doctorate by default.</li></ul>
   </div>
   <p className="mt-3 text-sm font-semibold">Separate review is required for current actual offerings, qualification vs specialization, immutable source evidence, unique live active category, protected existing identities/relations and safe intake controls. A source count or a clean field shape does not authorize import or publication.</p>
  </SectionCard></>:null}
 </div>;
}
