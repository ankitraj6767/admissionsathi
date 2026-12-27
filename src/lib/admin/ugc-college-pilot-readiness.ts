import 'server-only';
import {createHash} from 'node:crypto';
import review from '../../../data/verified/ugc-college-source-readiness-r71.json';
import {getUgcRegistrySourceRecord, UGC_REGISTRY_SOURCE} from '@/lib/ugc-registry-data';
import {matchUgcRegistryProgrammeCandidate} from '@/lib/ugc-institution-programme-candidates';
import {getUgcIntakeSourceReview} from './ugc-intake-preview';

export const UGC_COLLEGE_PILOT_ROUTE='/admin/catalogue-quality/ugc-intake/pilot';
export const UGC_COLLEGE_PILOT_LIMITS={colleges:3000,rankings:3000,states:300,cities:1000} as const;
export const UGC_COLLEGE_PILOT_ROW_BYTES=4096;
export const UGC_COLLEGE_PILOT_TIMEOUT_MS=4000;
const digest='747a2eaf1e04f2cf9b0a899384dae74c5e82f85bcce0bd01dc934657748ba418';
const fixed=['767','1172','786','1076','1034','765','209','993','213','973','139','53','1208'].map(x=>'ugc-university-'+x);
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const fold=(s:string)=>s.normalize('NFKC').toLocaleLowerCase('en-IN').trim();
const norm=(s:string)=>fold(s).replace(/[’']/g,'').replace(/&/g,' and ').replace(/\bgovt\.?\b/g,'government').replace(/\buniv\.?\b/g,'university').replace(/\binst\.?\b/g,'institute').replace(/[^\p{L}\p{N}]+/gu,'');
const valid=(v:unknown,n:number):v is string=>typeof v==='string'&&v.length>0&&v.length<=n&&v.trim()===v&&!/[\u0000-\u001f\u007f]/.test(v);
const isSlug=(v:unknown):v is string=>valid(v,140)&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const isId=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const slug=(s:string)=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120);
const status=(v:unknown)=>typeof v==='string'&&['active','inactive','archived'].includes(v);
const contentStatus=(v:unknown)=>typeof v==='string'&&['draft','in_review','scheduled','published','archived'].includes(v);
function domain(v:string){const u=new URL(v);if(!['http:','https:'].includes(u.protocol)||u.username||u.password||u.port||!/^([a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(u.hostname))throw new Error('Unreviewable site');return u.hostname.toLowerCase().replace(/^www\./,'');}
const domainMatch=(a:string,b:string)=>a===b||a.endsWith('.'+b)||b.endsWith('.'+a);
function tokens(name:string,city:string,state:string){
 const stripped=name.replace(/\s*\(autonomous\)\s*$/i,'').trim();
 const atoms=stripped.split(',').map(v=>v.trim());
 const terminal=atoms.at(-1);
 return [...new Set([name,stripped,...(atoms.length>1&&terminal&&[fold(city),fold(state)].includes(fold(terminal))?[atoms.slice(0,-1).join(',')]:[])].map(norm).filter(Boolean))];
}
type PublicRow={sourceId:string;name:string;state:string;city:string;ownership:string;website:string;locationSource:string;registrySource:string;retrievedOn:string};
type PublicSourceEvidence={sourceId:string;issuerName:string;issuerCity:string;issuerState:string;registryInstitutionType:string;registryListedPostalPin:string;issuerWebsite:string;issuerLocationEvidenceUrl:string;registryTableUrl:string;registrySnapshot:string;registryFile:string;registryFileSha256:string;reviewedSourceRowSha256:string;reviewedAliases:string[]};
type Candidate={publicRow:PublicRow;sourceEvidence:PublicSourceEvidence;keys:Set<string>;domain:string;expectedId:string;slug:string};
function load():Candidate[]{
 if(hash(JSON.stringify(review))!==digest||review.length!==81)throw new Error('Review digest drift');
 const selected=review.filter(p=>p.legacySource==='eligible'&&p.legacyCity===p.city&&p.legacyWebsite===p.reviewedWebsite&&p.sourceNameExact);
 if(selected.length!==13||JSON.stringify(selected.map(p=>p.id))!==JSON.stringify(fixed))throw new Error('Pilot scope drift');
 const rows=selected.map(p=>{
  const row=getUgcRegistrySourceRecord('university',p.id);
  const legacy=getUgcIntakeSourceReview('university',p.id);
  if(!row||row.kind!=='university'||!legacy?.candidate)throw new Error('Source unavailable');
  const exact=matchUgcRegistryProgrammeCandidate(row,UGC_REGISTRY_SOURCE.retrievedOn);
  if(!exact||hash(JSON.stringify(exact))!==p.sourceHash||exact.name!==p.name||row.name!==p.name||exact.city!==p.city||exact.state!==p.state||row.state!==p.state||exact.officialWebsite!==p.reviewedWebsite||legacy.candidate.website!==p.reviewedWebsite||legacy.candidate.city.city!==p.city||legacy.candidate.city.state!==p.state||legacy.candidate.ownership!==p.ownership||legacy.candidate.city.pin!==row.pincode||!/^\d{6}$/.test(row.pincode)||slug(p.name+' '+p.city)!==p.slug)throw new Error('Exact source drift');
  const keys=new Set([...tokens(p.name,p.city,p.state),...exact.aliases.flatMap(a=>tokens(a,p.city,p.state)),norm(p.slug)]);
  const sourceEvidence:PublicSourceEvidence={sourceId:p.id,issuerName:exact.name,issuerCity:exact.city,issuerState:exact.state,registryInstitutionType:exact.registryInstitutionType,registryListedPostalPin:row.pincode,issuerWebsite:exact.officialWebsite,issuerLocationEvidenceUrl:exact.locationSource,registryTableUrl:exact.registrySource,registrySnapshot:exact.registrySnapshot,registryFile:exact.registryFile,registryFileSha256:exact.registryFileSha256,reviewedSourceRowSha256:p.sourceHash,reviewedAliases:[...exact.aliases]};
  return {publicRow:{sourceId:p.id,name:p.name,state:p.state,city:p.city,ownership:p.ownership,website:p.reviewedWebsite,locationSource:exact.locationSource,registrySource:exact.registrySource,retrievedOn:exact.registrySnapshot},sourceEvidence,keys,domain:domain(p.reviewedWebsite),expectedId:hash('ugc-registry-v1:'+p.id).slice(0,24),slug:p.slug};
 });
 if(new Set(rows.map(r=>r.expectedId)).size!==13||new Set(rows.flatMap(r=>[...r.keys])).size!==rows.reduce((s,r)=>s+r.keys.size,0))throw new Error('Pilot internal identity collision');
 return rows;
}
let candidates:Candidate[]|null=null;
try{candidates=load();}catch{/* Fail closed on source drift. */}
export const getUgcCollegePilotRows=()=>candidates?.map(r=>({...r.publicRow}))??null;
export const getUgcCollegePilotMarkerIds=()=>candidates?.map(r=>r.publicRow.sourceId)??null;
/** Deterministic public-source review packet. Never accepts an online diagnostic,
 * database document, internal identifier, caller-supplied scope, or apply data. */
export function getUgcCollegePilotSourceHandoff():string|null{
 if(!candidates)return null;
 const payload={
  schemaVersion:1,
  kind:'SOURCE_EVIDENCE_REVIEW_ONLY_NOT_IMPORT',
  sourceScope:'Fixed 13 UGC university identity evidence records',
  offlineReportSha256:digest,
  candidateCount:candidates.length,
  noImportOrPublication:true,
  onlineComparisonIncluded:false,
  unresolvedRequirements:[
   'Re-review current issuer identity, postal locality, registry source revisions and exact aliases.',
   'Resolve unique active canonical State and City references with matching scalar state relationship.',
   'Reconcile all protected canonical identities, aliases, prior slugs, domains, source markers and references.',
   'Review structured immutable source provenance, all writer paths and uniqueness/concurrency discipline.',
   'Complete separate privilege/index/validator review and explicit additive transaction, private backup and recovery review.',
   'Current offering, programme, fees, courses, exams, category and admission facts require independent evidence.',
  ],
  evidence:candidates.map(c=>({...c.sourceEvidence,reviewedAliases:[...c.sourceEvidence.reviewedAliases]})),
 };
 return JSON.stringify({...payload,sourceReviewChecksum:hash(JSON.stringify(payload)),checksumMeaning:'Source-only reproducibility checksum, not an apply token or database snapshot.'},null,2)+'\n';
}

export type PilotProjection=Record<string,unknown>;
export type PilotDocuments=Record<keyof typeof UGC_COLLEGE_PILOT_LIMITS,readonly PilotProjection[]>;
type Reason='expected_college_id'|'protected_name_alias_or_slug'|'protected_website_domain'|'protected_source_marker'|'protected_ranking_identity'|'missing_ambiguous_or_inactive_state'|'missing_ambiguous_or_inactive_city';
export type UgcCollegePilotResult={available:false;reason:'source_unavailable'|'snapshot_limit'|'unreviewable_identity'|'unreviewable_geography'|'unreviewable_ranking'|'read_failed'}|{available:true;blocked:number;noCheckedCollision:number;checked:{colleges:number;rankings:number;states:number;cities:number};rows:{sourceId:string;state:'blocked'|'no_checked_collision';reasons:Reason[]}[]};
const uniqueIds=(rows:readonly PilotProjection[])=>rows.every(r=>r&&isId(r._id))&&new Set(rows.map(r=>r._id)).size===rows.length;
export function compareUgcCollegePilotReadiness(docs:PilotDocuments):UgcCollegePilotResult{
 if(!candidates)return {available:false,reason:'source_unavailable'};
 if((Object.keys(UGC_COLLEGE_PILOT_LIMITS) as (keyof PilotDocuments)[]).some(k=>!Array.isArray(docs[k])||docs[k].length>UGC_COLLEGE_PILOT_LIMITS[k]))return {available:false,reason:'snapshot_limit'};
 const ids=new Set<string>(),keys=new Set<string>(),domains=new Set<string>(),markers=new Set<string>();
 try{
  if(!uniqueIds(docs.colleges))throw new Error();
  for(const c of docs.colleges){
   if(!isId(c._id)||!isSlug(c.slug)||!valid(c.name,220)||!valid(c.cityName,120)||!valid(c.stateName,100)||!contentStatus(c.status)||typeof c.isDeleted!=='boolean'||!Array.isArray(c.aliases)||c.aliases.length>100||!c.aliases.every(a=>valid(a,220))||!Array.isArray(c.slugHistory)||c.slugHistory.length>100||!c.slugHistory.every(isSlug)||!(c.shortName===''||valid(c.shortName,60))||!(c.website===''||valid(c.website,500))||!Array.isArray(c.markerMatches)||c.markerMatches.length!==13||!c.markerMatches.every(v=>typeof v==='boolean'))throw new Error();
   ids.add(c._id);
   const words=[c.name,c.slug,...c.aliases,...c.slugHistory,...(c.shortName?[c.shortName]:[])];
   if(words.some(w=>!norm(w)))throw new Error();
   words.flatMap(w=>tokens(w,c.cityName as string,c.stateName as string)).forEach(k=>keys.add(k));
   if(c.website)domains.add(domain(c.website));
   c.markerMatches.forEach((m,i)=>{if(m)markers.add(fixed[i]!);});
  }
 }catch{return {available:false,reason:'unreviewable_identity'};}
 const rankingKeys=new Set<string>(),rankingOwners=new Set<string>();
 if(!uniqueIds(docs.rankings))return {available:false,reason:'unreviewable_ranking'};
 for(const r of docs.rankings){
  if(!isId(r.college)||!valid(r.collegeName,220)||!norm(r.collegeName)||!status(r.status))return {available:false,reason:'unreviewable_ranking'};
  rankingKeys.add(norm(r.collegeName));rankingOwners.add(r.college);
 }
 if(!uniqueIds(docs.states)||!uniqueIds(docs.cities)||docs.states.some(s=>!valid(s.name,100)||!status(s.status))||docs.cities.some(c=>!valid(c.name,120)||!valid(c.stateName,100)||!isId(c.state)||!status(c.status)))return {available:false,reason:'unreviewable_geography'};
 const rows=candidates.map(c=>{
  const reasons:Reason[]=[];
  if(ids.has(c.expectedId))reasons.push('expected_college_id');
  if([...c.keys].some(k=>keys.has(k)))reasons.push('protected_name_alias_or_slug');
  if([...domains].some(d=>domainMatch(d,c.domain)))reasons.push('protected_website_domain');
  if(markers.has(c.publicRow.sourceId))reasons.push('protected_source_marker');
  if(rankingOwners.has(c.expectedId)||[...c.keys].some(k=>rankingKeys.has(k)))reasons.push('protected_ranking_identity');
  const states=docs.states.filter(s=>fold(s.name as string)===fold(c.publicRow.state));
  const state=states.length===1?states[0]:null;
  if(!state||state.status!=='active'||state.name!==c.publicRow.state)reasons.push('missing_ambiguous_or_inactive_state');
  else {
   const cities=docs.cities.filter(x=>fold(x.name as string)===fold(c.publicRow.city)&&(x.state===state._id||fold(x.stateName as string)===fold(c.publicRow.state)));
   if(cities.length!==1||cities[0]?.state!==state._id||cities[0]?.stateName!==state.name||cities[0]?.name!==c.publicRow.city||cities[0]?.status!=='active')reasons.push('missing_ambiguous_or_inactive_city');
  }
  return {sourceId:c.publicRow.sourceId,state:reasons.length?'blocked' as const:'no_checked_collision' as const,reasons};
 });
 const blocked=rows.filter(r=>r.reasons.length).length;
 return {available:true,blocked,noCheckedCollision:13-blocked,checked:{colleges:docs.colleges.length,rankings:docs.rankings.length,states:docs.states.length,cities:docs.cities.length},rows};
}
