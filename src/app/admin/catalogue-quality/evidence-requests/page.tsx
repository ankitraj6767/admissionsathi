import type {Metadata} from 'next';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {AdminPageHeader} from '@/components/admin/admin-page-header';
import {SectionCard} from '@/components/shared/content-blocks';
import {requirePermissionPage} from '@/lib/auth/session';
import {EVIDENCE_REQUEST_LABELS,evidenceCollegeSlug} from '@/lib/evidence-requests';
import {getEvidenceRequestQueue} from '@/services/admin/evidence-request-queue.service';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Aggregate public evidence requests',robots:{index:false,follow:false},referrer:'no-referrer'};
export default async function EvidenceRequestQueuePage({searchParams}:{searchParams:Promise<{college?:string|string[]}>}){
 const actor=await requirePermissionPage('college.update');
 const input=(await searchParams).college,slug=evidenceCollegeSlug(input);
 const response=slug?await getEvidenceRequestQueue(actor,slug):null;
 return <div className="mx-auto max-w-[1500px] space-y-4">
   <AdminPageHeader title="Aggregate evidence requests" icon="ShieldCheck" description="Read-only student-requested research priorities for exact published public scopes." breadcrumbs={[{label:'Catalogue quality',href:'/admin/catalogue-quality'},{label:'Evidence requests'}]}/>
   <SectionCard title="Choose the public college" icon="Search">
     <form method="GET" action="/admin/catalogue-quality/evidence-requests" className="flex flex-wrap items-end gap-2">
       <label className="block min-w-0 flex-1 text-sm font-bold">Exact public college slug<input name="college" defaultValue={slug??''} required pattern="[a-z0-9][a-z0-9-]{0,159}" maxLength={160} className="mt-1 min-h-11 w-full rounded-xl border border-line px-3 text-sm" placeholder="Example: exact-college-slug"/></label>
       <button className="min-h-11 rounded-xl bg-navy px-4 text-sm font-bold text-white" type="submit">View aggregate</button>
     </form>
     <p className="mt-2 text-xs leading-relaxed text-ink-soft">No student identities, account row IDs, contact details, notes or request timestamps are shown. Counts denote saved-college requests grouped by exact public scope and topic, not proof that the evidence is missing. Unpublished programme scopes are withheld. Do not contact students or infer eligibility; use regular verified-source editorial review before publishing corrections.</p>
   </SectionCard>
   {input!==undefined&&!slug?<p role="status" className="rounded-xl border border-line p-4">Enter one valid public slug.</p>:null}
   {response?.status==='not_found'?<p role="status" className="rounded-xl border border-line p-4">No current published college matches this slug.</p>:null}
   {response?.status==='unavailable'?<p role="status" className="rounded-xl border border-line p-4">The aggregate queue is unavailable. Confirm the required request-scope index through index readiness; no count is inferred.</p>:null}
   {response?.status==='ready'?<SectionCard title={response.data.collegeName} icon="GraduationCap" description="Only current published scopes; scope counts are not admission or quality metrics.">
     <Link href={`/colleges/${response.data.slug}`} className="inline-flex min-h-11 items-center text-sm font-bold underline">Current public college record</Link>
     {response.data.rows.length===0?<p className="text-sm text-ink-soft">No requests in the current published scope.</p>:<div className="space-y-2">{response.data.rows.map(row=><article key={[row.scope,row.programmeId,row.topic].join(':')} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line p-3">
       <div className="min-w-0"><p className="font-bold break-words">{row.scope==='college'?'College-wide':row.programmeName??'Published programme'}</p><p className="text-xs text-ink-soft">{EVIDENCE_REQUEST_LABELS[row.topic]}</p>{row.scope==='programme'&&row.programmeId?<Link href={`/colleges/${response.data.slug}/courses#programme-${row.programmeId}`} className="inline-flex min-h-11 items-center text-xs font-bold underline">Public programme record</Link>:null}</div><p className="font-bold tabular-nums">{row.count} {row.count===1?'request':'requests'}</p>
     </article>)}</div>}
     {response.data.more?<p className="mt-2 text-xs text-ink-soft">First 100 aggregate scopes shown; additional groups exist.</p>:null}
   </SectionCard>:null}
 </div>;
}
