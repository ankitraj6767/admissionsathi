import type {Metadata} from 'next';
import {Suspense} from 'react';
import {redirect} from 'next/navigation';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {AdminContentLoading} from '@/components/admin/admin-content-loading';
import {AdminPageHeader} from '@/components/admin/admin-page-header';
import {SectionCard} from '@/components/shared/content-blocks';
import {Badge} from '@/components/ui/primitives';
import {requirePermissionPage} from '@/lib/auth/session';
import {can} from '@/lib/auth/rbac';
import {safeCatalogueEvidenceUrl} from '@/lib/catalogue-quality';
import {EXAM_PILOT_READINESS_ROUTE,getExamPilotSourceRows,type ExamPilotReadinessResult} from '@/lib/admin/exam-pilot-readiness';
import {getExamPilotReadiness} from '@/services/admin/exam-pilot-readiness.service';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Exam identity pilot readiness',robots:{index:false,follow:false}};
const action='inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50';
const reasons={
 expected_exam_id:'Existing deterministic exam identifier',
 exact_current_identity_or_history:'Existing exact normalized name, slug, short name, alias or prior slug',
 reviewed_source_alias:'Existing reviewed source identity or alias',
 expected_exam_date_reference:'Existing checked exam-date association or expected event identifier',
} as const;
const unavailable={
 source_unavailable:'The exact reviewed source pilot is unavailable.',
 snapshot_limit:'The bounded complete identity/date check exceeded its review limit.',
 unreviewable_identity:'At least one identity projection or source marker could not be safely reviewed.',
 unreviewable_date:'At least one checked exam-date association could not be safely reviewed.',
 read_failed:'The current database comparison was unavailable or timed out.',
} as const;

export default async function ExamIdentityPilotReadinessPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const actor=await requirePermissionPage('exam.read');
 if(!can(actor,'exam.manage'))redirect('/403');
 const check=(await searchParams).check==='1';
 // A static source preview is independent of the optional read-only check.
 const report=check?getExamPilotReadiness(actor):Promise.resolve(null);
 return <div className="mx-auto max-w-[1300px] space-y-4">
  <AdminPageHeader title="Exam identity pilot readiness" icon="ShieldCheck"
   description="Review the fixed thirteen issuer-backed identity drafts against protected catalogue identities. Nothing can be imported, edited or published here."
   breadcrumbs={[{label:'Exams',href:'/admin/exams'},{label:'Official source review',href:'/admin/exams/source-review'},{label:'Pilot readiness'}]}/>
  <SectionCard title="Read-only identity comparison" icon="Database">
   <p className="text-sm leading-relaxed text-ink-soft">The 13 reviewed 2027 source identities are a draft-only proposal, not current admission offers or live catalogue records. The optional check reads bounded identity fields from all statuses including deleted/archive, plus exact expected exam-date associations. No student, account, CRM, course or college records are read.</p>
   <p className="mt-2 text-sm font-semibold text-ink">No checked collision is not approval to import or publish. The comparison is nontransactional and does not inspect database privileges, indexes, other reference collections or concurrent writers.</p>
   <form method="get" action={EXAM_PILOT_READINESS_ROUTE} className="mt-3 flex flex-wrap items-center gap-2">
    <button type="submit" name="check" value="1" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Check pilot identity collisions</button>
    {check?<Link href={EXAM_PILOT_READINESS_ROUTE} className={action}>Close comparison</Link>:null}
    <Link href="/admin/exams/source-review" className={action}>All reviewed exam sources</Link>
   </form>
  </SectionCard>
  <Suspense fallback={<AdminContentLoading label={check?'Checking protected identities':'Loading reviewed pilot'} />}><PilotContents check={check} reportPromise={report}/></Suspense>
 </div>;
}
async function PilotContents({check,reportPromise}:{check:boolean;reportPromise:Promise<ExamPilotReadinessResult|null>}){
 const rows=getExamPilotSourceRows(),report=await reportPromise;
 const verified=report?.available?report:null;
 const matches=new Map(verified?.rows.map(r=>[r.slug,r] as const));
 return <SectionCard title="Exact reviewed identity pilot" icon="BookOpenCheck">
  {verified?<dl className="mb-3 grid gap-2 sm:grid-cols-2">
   <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">Protected collision</dt><dd className="text-xl font-extrabold text-navy-900">{verified.blocked}</dd></div>
   <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">No checked collision observed</dt><dd className="text-xl font-extrabold text-navy-900">{verified.noCheckedCollision}</dd></div>
   <p className="text-xs text-ink-soft sm:col-span-2">Checked {verified.checkedExamDocuments.toLocaleString('en-IN')} all-status exam documents and {verified.checkedDateReferences.toLocaleString('en-IN')} matching date references. These are scoped checks, not an apply-clearance result.</p>
  </dl>:<p role="status" className="mb-3 rounded-xl border border-line bg-page p-3 text-sm text-ink-soft">{report&&!report.available?unavailable[report.reason]:check?'Comparison unavailable.':'Database not checked.'} No blocked or no-collision counts have been inferred.</p>}
  {!rows?<p role="status" className="text-sm text-ink-soft">The exact packaged pilot is unavailable.</p>:<ul className="grid gap-3 lg:grid-cols-2">
   {rows.map(row=>{const result=matches.get(row.slug),href=safeCatalogueEvidenceUrl(row.identitySource);return <li key={row.slug} className="min-w-0 rounded-xl border border-line bg-white p-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><p className="text-xs font-bold text-ink-soft">Cohort {row.cohort} · 2027 issuer-listed edition</p><Badge tone={result?.state==='blocked'?'red':'neutral'}>{result?.state==='blocked'?'Protected collision':result?'No checked collision':'Not checked'}</Badge></div>
    <h3 className="mt-1 break-words font-extrabold text-navy-900">{row.name}</h3>
    <p className="mt-1 text-xs text-ink-soft">{row.level} · {row.category} · {row.mode.join(', ')}</p>
    {href?<a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-semibold text-navy-700 underline">Official identity evidence ↗</a>:null}
    {result?.reasons.length?<ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-soft">{result.reasons.map(r=><li key={r}>{reasons[r]}; existing record remains protected.</li>)}</ul>:null}
   </li>;})}
  </ul>}
 </SectionCard>;
}
