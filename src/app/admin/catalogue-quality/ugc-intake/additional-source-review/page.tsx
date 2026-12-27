import type {Metadata} from 'next';
import {redirect} from 'next/navigation';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {AdminPageHeader} from '@/components/admin/admin-page-header';
import {SectionCard} from '@/components/shared/content-blocks';
import {requirePermissionPage} from '@/lib/auth/session';
import {can} from '@/lib/auth/rbac';
import {getUgcAdditionalEightSummary} from '@/lib/admin/ugc-additional-eight-summary';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Additional UGC source identity review',robots:{index:false,follow:false}};
const btn='inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-navy-600';
const source='inline-flex min-h-11 items-center break-words text-sm font-bold text-navy-700 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-navy-600';
export default async function UgcAdditionalEightPage(){
 const actor=await requirePermissionPage('college.read');
 if(!can(actor,'college.create'))redirect('/403');
 const summary=getUgcAdditionalEightSummary();
 return <div className="mx-auto max-w-[1300px] space-y-4">
  <AdminPageHeader title="Additional UGC university source review" description="Fixed source evidence for eight additional identities. Offline readiness only; not canonical College drafts or an import workflow." icon="BookOpenCheck" breadcrumbs={[{label:'Catalogue quality',href:'/admin/catalogue-quality'},{label:'UGC source intake',href:'/admin/catalogue-quality/ugc-intake'},{label:'Additional source review'}]} actions={<Link href="/admin/catalogue-quality/ugc-intake" className={btn}>Back to UGC source intake</Link>}/>
  <SectionCard title="Source-only evidence and schema readiness" icon="ShieldCheck">
   <p className="text-sm leading-relaxed text-ink-soft">This packaged report summarizes exact UGC registry and issuer source checks and disconnected College shape validation. It does not query live College, State, City or ranking records. It is separate from the fixed 13-university pilot.</p>
   {!summary?<p role="status" className="mt-3 rounded-xl border border-line bg-page p-3 text-sm">Exact reviewed report unavailable. No source or readiness counts inferred.</p>:<>
    <p className="mt-2 text-xs text-ink-soft">Registry retrieved {summary.registrySnapshot} · Source reviewed {summary.reviewedOn}.</p>
    <dl className="mt-3 grid gap-2 sm:grid-cols-3">
     <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">UGC source registry rows</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums">{summary.sourceRegistryCount.toLocaleString('en-IN')}</dd></div>
     <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">Additional source candidates reviewed</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums">{summary.sourceCandidates}</dd></div>
     <div className="rounded-xl border border-line bg-page p-3"><dt className="text-xs font-bold text-ink-soft">Complete canonical shapes in offline check</dt><dd className="mt-1 text-2xl font-extrabold tabular-nums">{summary.completeOfflineShapes}<span className="block text-xs font-normal text-ink-soft">Not a count of live profiles.</span></dd></div>
    </dl>
    <p className="mt-3 text-sm">All eight partial shapes lack mandatory live State and City references. Scoped public profile-route checks returned 404 and name-filtered directories showed no exact matching institution card. These observations are not proof of all-status database absence or unique canonical identity.</p>
   </>}
  </SectionCard>
  {summary?<><SectionCard title="Eight exact reviewed institution identities" icon="Building2">
   <ul className="grid gap-3 lg:grid-cols-2">{summary.rows.map(r=><li key={r.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-3">
    <p className="text-xs font-bold text-ink-soft">{r.sourceId} · Source-only identity</p><h3 className="mt-1 break-words font-extrabold text-navy-900">{r.issuerName}</h3>
    {r.registryName!==r.issuerName?<p className="mt-1 text-xs text-ink-soft">Literal registry name: {r.registryName}</p>:null}
    <p className="mt-1 text-sm text-ink-soft">{r.city}, {r.state} · Listed PIN {r.pin}</p>
    <p className="mt-1 text-xs font-semibold">Registry designation: {r.registryType} · Reviewed mapping: {r.ownershipMapping}</p>
    <p className="mt-2 text-xs leading-relaxed text-ink-soft">{r.evidenceNote}</p>
    <p className="mt-2 text-xs font-bold text-ink">State and City references unresolved</p>
    <div className="mt-1 flex flex-wrap gap-x-3">
     <a href={r.website} target="_blank" rel="noopener noreferrer" className={source}>Official university website ↗</a>
     <a href={r.location} target="_blank" rel="noopener noreferrer" className={source}>Issuer location evidence ↗</a>
     <a href={r.type} target="_blank" rel="noopener noreferrer" className={source}>Issuer institution type evidence ↗</a>
     <a href={r.registry} target="_blank" rel="noopener noreferrer" className={source}>UGC registry table ↗</a>
    </div>
   </li>)}</ul>
  </SectionCard>
  <SectionCard title="Unresolved prerequisites before separate reviewed intake" icon="Database">
   <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-ink-soft">
    <li>Resolve one exact active State and City using actual scalar references, and check City.state and City.stateName against State. Missing, ambiguous, inactive or mismatched geography blocks intake.</li>
    <li>Reconcile exact names, aliases, prior slugs, source identifiers, domains, ranking/reference associations and duplicates across all statuses including archived, deleted and draft profiles. A public 404 is not clearance.</li>
    <li>Review current issuer identity, source provenance, all writer paths, concurrency and uniqueness safeguards, database permissions and backup/recovery in a separate authorized intake review.</li>
    <li>Source identities do not establish course links, modes, tuition, seats, approvals or current admissions. No imports or publication can be performed here.</li>
   </ul>
  </SectionCard>
  <SectionCard title={summary.withheld.length+' other prior source shortlist entries withheld'} icon="BookOpenCheck">
   <ul className="grid gap-2 md:grid-cols-2">{summary.withheld.map(c=><li key={c.sourceId} className="rounded-lg border border-line p-3"><p className="text-xs font-bold">{c.sourceId}</p><p className="mt-1 text-xs leading-relaxed text-ink-soft">{c.reason}</p></li>)}</ul>
   <p className="mt-2 text-xs text-ink-soft">Withheld from this bounded cohort, not an assertion that an institution does not exist.</p>
  </SectionCard></>:null}
 </div>;
}
