import type {Metadata} from 'next';
import {Suspense} from 'react';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {redirect} from 'next/navigation';
import {AdminPageHeader} from '@/components/admin/admin-page-header';
import {AdminContentLoading} from '@/components/admin/admin-content-loading';
import {SectionCard} from '@/components/shared/content-blocks';
import {requirePermissionPage} from '@/lib/auth/session';
import {can} from '@/lib/auth/rbac';
import {safeCatalogueEvidenceUrl} from '@/lib/catalogue-quality';
import {getUgcCollegePilotRows,getUgcCollegePilotSourceHandoff,UGC_COLLEGE_PILOT_ROUTE,type UgcCollegePilotResult} from '@/lib/admin/ugc-college-pilot-readiness';
import {UgcCollegePilotDownload} from '@/components/admin/ugc-college-pilot-download';
import {getUgcCollegePilotReadiness} from '@/services/admin/ugc-college-pilot-readiness.service';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'UGC university pilot readiness',robots:{index:false,follow:false}};
const link='inline-flex min-h-11 items-center rounded-xl border border-line bg-white px-3 text-sm font-bold text-navy-700 hover:bg-navy-50';
const reasons={
 expected_college_id:'Existing deterministic college identity',
 protected_name_alias_or_slug:'Existing protected name, alias, short name, slug or prior slug',
 protected_website_domain:'Overlapping protected website domain',
 protected_source_marker:'Existing source identifier in a protected source note',
 protected_ranking_identity:'Existing historical ranking identity',
 missing_ambiguous_or_inactive_state:'Missing, ambiguous, inactive or mismatched state',
 missing_ambiguous_or_inactive_city:'Missing, ambiguous, inactive or mismatched city/state pair',
} as const;
const unavailable={source_unavailable:'Exact source review unavailable.',snapshot_limit:'Bounded comparison exceeded the review limit.',unreviewable_identity:'Protected identity fields could not be safely reviewed.',unreviewable_geography:'Protected geography fields could not be safely reviewed.',unreviewable_ranking:'Protected ranking fields could not be safely reviewed.',read_failed:'Database comparison unavailable or timed out.'} as const;
export default async function UgcCollegePilotPage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const actor=await requirePermissionPage('college.read');
 if(!can(actor,'college.create'))redirect('/403');
 const checked=(await searchParams).check==='1';
 const comparison=checked?getUgcCollegePilotReadiness(actor):Promise.resolve(null);
 const sourceHandoff=getUgcCollegePilotSourceHandoff();
 return <div className="space-y-4">
  <AdminPageHeader title="UGC university pilot readiness" description="Read-only comparison of 13 fixed reviewed source identities against protected catalogue identities and geography." icon="ShieldCheck" breadcrumbs={[{label:'Catalogue quality',href:'/admin/catalogue-quality'},{label:'UGC intake',href:'/admin/catalogue-quality/ugc-intake'},{label:'Pilot readiness'}]}/>
  <SectionCard title="Explicit read-only comparison" icon="Database">
   <p className="text-sm leading-relaxed text-ink-soft">These 13 source university identities are a preliminary draft review only, not live profiles. The optional check reads bounded scalar identity fields from all-status College and Ranking documents, and exact active State and City pairs. It reads no user or student records and creates or edits nothing.</p>
   <p className="mt-2 font-semibold text-sm">No checked blocker is not import clearance. This nontransactional comparison does not establish privileges, indexes, other references, current programme approvals or ongoing writer consistency.</p>
   <form method="get" action={UGC_COLLEGE_PILOT_ROUTE} className="mt-3 flex flex-wrap items-center gap-2">
    <button name="check" value="1" type="submit" className="min-h-11 rounded-xl bg-navy-700 px-4 text-sm font-bold text-white">Check protected identities and geography</button>
    {checked?<Link href={UGC_COLLEGE_PILOT_ROUTE} className={link}>Close comparison</Link>:null}
    <Link href="/admin/catalogue-quality/ugc-intake" className={link}>All UGC source records</Link>
   </form>
  </SectionCard>
  <SectionCard title="Source-only review handoff" icon="Download">
   <p className="text-sm leading-relaxed text-ink-soft">Download the fixed public source evidence for these 13 reviewed identities, including issuer labels, evidence URLs, source-row checksums and unresolved review requirements. The file never includes the optional database comparison. It is not an import file, apply token, publication approval or live catalogue record.</p>
   {sourceHandoff?<UgcCollegePilotDownload sourceJson={sourceHandoff}/>:<p role="status" className="mt-2 text-sm text-ink-soft">The exact packaged source review download is unavailable.</p>}
  </SectionCard>
  <Suspense fallback={<AdminContentLoading label={checked?'Checking identities and geography':'Loading reviewed pilot'}/>}><Contents checked={checked} comparison={comparison}/></Suspense>
 </div>;
}
async function Contents({checked,comparison}:{checked:boolean;comparison:Promise<UgcCollegePilotResult|null>}){
 const rows=getUgcCollegePilotRows(),result=await comparison,verified=result?.available?result:null;
 const matches=new Map(verified?.rows.map(r=>[r.sourceId,r]));
 return <SectionCard title="Exact reviewed source identities" icon="BookOpenCheck">
  {verified?<div className="mb-3 rounded-xl border border-line bg-page p-3"><p className="font-bold">Protected blockers: {verified.blocked} · No checked blocker: {verified.noCheckedCollision}</p><p className="mt-1 text-xs text-ink-soft">Compared {verified.checked.colleges.toLocaleString('en-IN')} college, {verified.checked.rankings.toLocaleString('en-IN')} ranking, {verified.checked.states.toLocaleString('en-IN')} state and {verified.checked.cities.toLocaleString('en-IN')} city documents. No import is authorised.</p></div>:<p role="status" className="mb-3 rounded-xl border border-line bg-page p-3 text-sm">{result&&!result.available?unavailable[result.reason]:checked?'Comparison unavailable.':'Database not checked.'} No blocker counts inferred.</p>}
  {rows?<ul className="grid gap-3 lg:grid-cols-2">{rows.map(r=>{const match=matches.get(r.sourceId),href=safeCatalogueEvidenceUrl(r.locationSource);return <li key={r.sourceId} className="min-w-0 rounded-xl border border-line bg-white p-3">
   <p className="text-xs font-semibold text-ink-soft">{r.sourceId} · Reviewed {r.retrievedOn}</p><h3 className="mt-1 font-extrabold break-words">{r.name}</h3>
   <p className="text-sm text-ink-soft">{r.city}, {r.state} · Source type mapping: {r.ownership}</p>
   <p className="mt-1 text-xs font-bold">{match?.state==='blocked'?'Protected blocker':match?'No checked blocker':'Not checked'}</p>
   {href?<a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-xs font-bold underline">Official location evidence ↗</a>:null}
   {match?.reasons.length?<ul className="list-disc pl-4 space-y-1 text-xs text-ink-soft">{match.reasons.map(reason=><li key={reason}>{reasons[reason]}</li>)}</ul>:null}
  </li>;})}</ul>:<p role="status">The exact packaged source pilot is unavailable.</p>}
 </SectionCard>;
}
