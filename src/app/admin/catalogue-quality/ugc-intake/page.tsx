import type {Metadata} from 'next';
import {IntentLink as Link} from '@/components/ui/intent-link';
import {redirect} from 'next/navigation';
import {AdminPageHeader} from '@/components/admin/admin-page-header';
import {requirePermissionPage} from '@/lib/auth/session';
import {can} from '@/lib/auth/rbac';
import {ugcRegistryPage,ugcRegistryStates,type UgcRegistryQuery,type UgcRegistryRecord,UGC_REGISTRY_SOURCE} from '@/lib/ugc-registry-data';
import {getUgcIntakePreview} from '@/services/admin/ugc-intake-preview.service';
import type {UgcIntakePreview,UgcIntakeBlocker} from '@/lib/admin/ugc-intake-preview';

export const dynamic='force-dynamic';
export const metadata:Metadata={title:'UGC institution source intake preview',robots:{index:false,follow:false}};
const path='/admin/catalogue-quality/ugc-intake';
const button='inline-flex min-h-11 max-w-full items-center rounded-xl border border-line bg-white px-3 py-2 text-sm font-bold text-navy-700 hover:bg-navy-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy-600';
const field='mt-1 min-h-11 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm';
function ugcIntakeHref(query:UgcRegistryQuery,page:number,row?:Pick<UgcRegistryRecord,'kind'|'sourceId'>){
    const params=new URLSearchParams();
    if(query.q)params.set('q',query.q);
    if(query.kind!=='all')params.set('kind',query.kind);
    if(query.state)params.set('state',query.state);
    if(page>1)params.set('page',String(page));
    if(row){params.set('sourceKind',row.kind);params.set('sourceId',row.sourceId);}
    return path+(params.size?'?'+params.toString():'');
}
const blockers:Record<UgcIntakeBlocker,string>={
 ambiguous_name_within_state:'Source name is ambiguous within the state.',
 ownership_not_explicitly_mappable:'The listed management or aid designation does not establish an exact supported ownership value.',
 postal_city_or_PIN_needs_evidence:'A unique postal city and PIN cannot be matched from the exact source address and reviewed city evidence.',
 shared_website_identity_needs_review:'The listed website is shared across institutions; review the exact campus and identity.',
 prior_reviewed_identity_collision:'The source identity or listed web domain overlaps a previously reviewed institution; reconcile rather than duplicate.',
 name_repeated_or_alias_overlap:'Source names or reviewed normalized aliases overlap across institutions.',
 protected_existing_identity_or_ranking:'An existing protected profile, name/alias, slug, source marker, domain or historical ranking identity conflicts. Archived/deleted/draft profiles also block.',
 missing_ambiguous_or_inactive_state:'The exact state is missing, ambiguous or inactive in the canonical catalogue.',
 missing_ambiguous_or_inactive_city:'The exact city/state reference is missing, ambiguous or inactive in the canonical catalogue.',
 deterministic_id_collision:'The deterministic identity is already occupied; reconcile manually.',
 unknown_source_policy:'The source record did not receive a consistent eligibility result.',
};
function Preview({value}:{value:UgcIntakePreview}){
 const {source,candidate,handoff}=value;
 const command='node --import tsx --conditions=react-server scripts/import-ugc-registry-identities.mjs --validate-only --source-kind='+source.kind+' --source-id='+source.sourceId;
 return <section aria-labelledby="ugc-intake-preview" className="min-w-0 space-y-3 rounded-xl border border-line bg-white p-4">
  <h2 id="ugc-intake-preview" className="text-base font-extrabold text-navy-900">Selected source: {source.name}</h2>
  <p className="break-words text-xs font-semibold text-ink-soft">{source.sourceId} · Retrieved {source.retrievedOn} · {source.tableDesignation}</p>
  <p className="text-sm text-ink">Source address: {source.address}. Listed type: {source.institutionType}.</p>
  <a className={button} href={source.sourceUrl} target="_blank" rel="noopener noreferrer">Open official UGC table (new tab)</a>
  <div className="rounded-xl border border-line bg-page p-3">
   <h3 className="font-extrabold text-navy-900">{value.state==='reviewable'?'Preliminary one-record review ready':value.state==='unavailable'?'Canonical collision checks unavailable':value.state==='protected'?'Protected existing identity or geography':'Source listing only — review required'}</h3>
   {value.blocker?<p className="mt-1 text-sm">{blockers[value.blocker]}</p>:null}
   {value.state==='unavailable'?<p className="mt-1 text-sm">Database access or the bounded collision check did not complete. No new-identity conclusion is available.</p>:null}
   {candidate?<><dl className="mt-3 grid gap-2 sm:grid-cols-2">
     {[['Exact postal city',candidate.city],['PIN',candidate.pin],['Ownership',candidate.ownership],['Proposed slug',candidate.slug],['Source address segment',candidate.addressAtom],['UGC-listed website (not independently verified)',candidate.website??'Not listed']].map(([label,data])=><div key={label} className="min-w-0 rounded-lg bg-white p-2"><dt className="text-xs font-semibold text-ink-soft">{label}</dt><dd className="break-all text-sm font-bold text-ink">{data}</dd></div>)}
    </dl><p className="mt-3 font-semibold text-sm">Provisional source note (read-only)</p><p className="mt-1 break-words text-sm leading-relaxed text-ink-soft">{candidate.sourceNote}</p><p className="mt-2 text-xs text-ink-soft">A single current snapshot check does not reserve an identity or guarantee batch eligibility. Repeat the reviewed operator preview before any future import.</p></>:null}
  </div>
  <details className="min-w-0 rounded-xl border border-line p-3">
   <summary className="min-h-11 cursor-pointer py-2 text-sm font-bold text-navy-800">Exact read-only operator handoff</summary>
   <p className="text-sm leading-relaxed text-ink-soft">Share the exact source tuple and source-only digest with the authorised operator. The offline command below revalidates the selected source; it does not connect to the database, reserve an identity or approve an import.</p>
   <p className="mt-3 text-xs font-bold">Source digest</p><code className="block break-all rounded-lg bg-page p-2 text-xs">{handoff.sourceDigest}</code>
   <p className="mt-3 text-xs font-bold">Offline exact source check (copy as one command)</p><pre className="whitespace-pre-wrap break-all rounded-lg bg-page p-3 text-xs">{command}</pre>
   <p className="mt-2 text-xs leading-relaxed text-ink-soft">The operator may separately request an exact read-only collision preview using the configured database. The selector rejects apply; review all collisions through the existing migration process. Do not include database credentials in the handoff.</p>
  </details>
  <p className="text-xs leading-relaxed text-ink-soft">This page creates, updates and publishes nothing. A UGC listing does not establish current programme approval, eligibility, fees, seats, admissions or a canonical public profile.</p>
 </section>;
}
export default async function UgcIntakePage({searchParams}:{searchParams:Promise<Record<string,string|string[]|undefined>>}){
 const actor=await requirePermissionPage('college.read');
 if(!can(actor,'college.create'))redirect('/403');
 const params=await searchParams;
 const result=ugcRegistryPage(params);
 const selected=params.sourceId!==undefined||params.sourceKind!==undefined;
 const preview=selected?await getUgcIntakePreview(actor,params.sourceKind,params.sourceId):null;
 return <div className="space-y-5">
  <AdminPageHeader title="UGC source intake preview" description="Review one exact institution source record against protected catalogue identities. Nothing is created or published." icon="BookOpenCheck" breadcrumbs={[{label:'Catalogue quality',href:'/admin/catalogue-quality'},{label:'UGC source intake'}]}/>
  <Link href="/admin/catalogue-quality/ugc-intake/pilot" className={button}>Review exact 13-university readiness pilot</Link>
  <Link href="/admin/catalogue-quality/ugc-intake/additional-source-review" className={button}>Review eight additional source identities</Link>
  <section className="rounded-xl border border-line bg-white p-4 space-y-3">
   <h2 className="font-extrabold text-navy-900">Find an exact UGC source row</h2>
   <p className="text-xs leading-relaxed text-ink-soft">Snapshot reviewed {UGC_REGISTRY_SOURCE.retrievedOn}. Source IDs identify records within this snapshot; the college table serial is not a permanent regulator institution ID.</p>
   <form method="get" action={path} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 items-end">
    <label className="text-xs font-bold text-ink">Institution name or place<input type="search" name="q" defaultValue={result.query.q} maxLength={80} className={field}/></label>
    <label className="text-xs font-bold text-ink">Source type<select name="kind" defaultValue={result.query.kind} className={field}><option value="all">All types</option><option value="college">College</option><option value="university">University</option></select></label>
    <label className="text-xs font-bold text-ink">State<select name="state" defaultValue={result.query.state} className={field}><option value="">All states</option>{ugcRegistryStates.map(state=><option key={state}>{state}</option>)}</select></label>
    <button type="submit" className={button}>Search source rows</button>
   </form>
   <p className="text-sm text-ink-soft">{result.total.toLocaleString('en-IN')} source rows match. Page {result.query.page} of {result.pages}.</p>
   <ul className="grid gap-2 sm:grid-cols-2">{result.rows.map(row=><li key={row.sourceId} className="min-w-0 rounded-xl border border-line p-3"><p className="break-words text-sm font-bold">{row.name}</p><p className="break-words text-xs text-ink-soft">{row.state} · {row.kind} · {row.sourceId}</p><Link href={ugcIntakeHref(result.query,result.query.page,row)} className={'mt-2 '+button}>Review this source row<span className="sr-only">: {row.name}</span></Link></li>)}</ul>
   {!result.rows.length?<p className="text-sm text-ink-soft">No matching source row in the current snapshot.</p>:null}
   <nav aria-label="Source rows pages" className="flex flex-wrap gap-2">
    {result.query.page>1?<Link className={button} href={ugcIntakeHref(result.query,result.query.page-1)}>Previous</Link>:null}
    {result.query.page<result.pages?<Link className={button} href={ugcIntakeHref(result.query,result.query.page+1)}>Next</Link>:null}
   </nav>
  </section>
  {preview?<Preview value={preview}/>:selected?<p role="status" className="rounded-xl border border-line bg-white p-4">The exact source type and ID did not match a current source row.</p>:null}
 </div>;
}
