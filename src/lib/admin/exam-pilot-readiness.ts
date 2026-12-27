import 'server-only';
import {createHash} from 'node:crypto';
import review from '../../../data/verified/exam-identity-draft-readiness-r65.json';
import {getOfficialExamCatalogueRecords} from '@/lib/official-exam-catalogue';
import {examSourceIdentityMatchesRecord} from '@/lib/exam-source-identity-provenance';

export const EXAM_PILOT_READINESS_ROUTE='/admin/exams/source-review/pilot';
export const EXAM_PILOT_IDENTITY_LIMIT=3000;
export const EXAM_PILOT_DATE_LIMIT=500;
export const EXAM_PILOT_ROW_BYTES=4096;
export const EXAM_PILOT_MAX_TIME_MS=4000;
const expectedReviewDigest='99f8a548921303379e091e6c976cc898ccebb519705e0c3b0dee5f50989154b1';
const fixed=['cmat','ceed','niftee','comedk-uget','nest','iat','aifset','nta-acc-cee','xim-xgmt','anant-adept','vignan-vsat','sathyabama-saeee','iihm-echat'];
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const hash=(v:string)=>createHash('sha256').update(v).digest('hex');
const digest=(v:unknown)=>hash(JSON.stringify(sorted(v)));
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const bounded=(v:unknown,n:number):v is string=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=n;
const slug=(v:unknown):v is string=>bounded(v,140)&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const statuses=new Set(['draft','in_review','scheduled','published','archived']);
const retired=norm('dpu-gbsrc-entrance'),canonical=norm('dpu-aie-test');
function normalizedKeys(values:string[]):Set<string>{
 const out=new Set(values.map(norm));
 if(out.has(''))throw new Error('Invalid identity token');
 if(out.has(retired)||out.has(canonical)){out.add(retired);out.add(canonical);}
 return out;
}
type PublicPilotRow={slug:string;name:string;shortName:string;cohort:number;reviewedOn:string;level:string;category:string;mode:string[];identitySource:string};
type Candidate={publicRow:PublicPilotRow;expectedExamId:string;expectedEventIds:string[];tokens:Set<string>};

function readPilotCandidates():Candidate[]{
 const {offlineReviewDigest,...payload}=review;
 if(offlineReviewDigest!==expectedReviewDigest||digest(payload)!==expectedReviewDigest||
    review.mode!=='OFFLINE_R65_SOURCE_IDENTITY_READINESS_NOT_APPLY'||review.schemaVersion!==1||
    JSON.stringify(review.pilot13)!==JSON.stringify(fixed)||review.sourceManifestDigests.length!==46)throw new Error('Pilot source review drift');
 const current=getOfficialExamCatalogueRecords();
 const rows=fixed.map(slug=>{
  const matches=current.filter(r=>r.slug===slug),pins=review.candidates.filter(r=>r.slug===slug);
  if(matches.length!==1||pins.length!==1)throw new Error('Pilot source unavailable');
  const row=matches[0]!,p=pins[0]!;
  const {cohort,reviewedOn,...literal}=row;
  const expectedExamId=hash('exam-cohort-'+cohort+'|'+slug).slice(0,24);
  if(row.examYear!==2027||!['National','State'].includes(row.level)||!row.mode.length||
    p.cohort!==cohort||p.reviewedOn!==reviewedOn||p.sourceRowSha256!==digest(literal)||p.expectedExamId!==expectedExamId||p.proposedStatus!=='in_review')throw new Error('Pilot exact source differs');
  const pin=review.sourceManifestDigests[cohort-1];
  if(!pin||pin.sha256!==p.manifestSha256||pin.cohort!==cohort)throw new Error('Pilot manifest pin differs');
  const tokens=normalizedKeys([slug,row.name,row.shortName,...row.aliases]);
  const proof={schemaVersion:1,sourceFamilySlug:slug,sourceCohort:cohort,sourceManifestSha256:p.manifestSha256,sourceRowSha256:p.sourceRowSha256,reviewedOn,edition:row.examYear,issuerIdentityUrl:row.identitySource,issuerWebsite:row.officialWebsite,aliases:row.aliases,normalizedIdentityKeys:[...tokens].sort()};
  const marker={...proof,provenanceDigest:digest(proof)};
  if(!examSourceIdentityMatchesRecord(marker,{...literal,_id:expectedExamId,slugHistory:[]}))throw new Error('Pilot reviewed marker differs');
  return {publicRow:{slug,name:row.name,shortName:row.shortName,cohort,reviewedOn,level:row.level,category:row.category,mode:[...row.mode],identitySource:row.identitySource},expectedExamId,expectedEventIds:row.events.map(e=>hash(`exam-cohort-${cohort}-event|${slug}|${row.examYear}|${e.key}`).slice(0,24)),tokens};
 });
 if(new Set(rows.map(r=>r.expectedExamId)).size!==13)throw new Error('Pilot deterministic ID collision');
 const keys=rows.flatMap(r=>[...r.tokens]);if(new Set(keys).size!==keys.length)throw new Error('Pilot identity token collision');
 return rows;
}
let candidates:Candidate[]|null=null;
try{candidates=readPilotCandidates();}catch{/* source-only review fails closed */}

/** Only public reviewed source descriptors; no target database identifiers. */
export function getExamPilotSourceRows():PublicPilotRow[]|null{return candidates?.map(r=>({...r.publicRow,mode:[...r.publicRow.mode]}))??null;}
export function getExamPilotReferenceIds(){return candidates?{examIds:candidates.map(r=>r.expectedExamId),eventIds:candidates.flatMap(r=>r.expectedEventIds)}:null;}

export type PilotIdentityProjection=Record<string,unknown>;
export type PilotDateProjection={_id:unknown;exam:unknown};
type Reason='expected_exam_id'|'exact_current_identity_or_history'|'reviewed_source_alias'|'expected_exam_date_reference';
export type ExamPilotReadinessResult={available:true;checkedExamDocuments:number;checkedDateReferences:number;blocked:number;noCheckedCollision:number;rows:{slug:string;state:'blocked'|'no_checked_collision';reasons:Reason[]}[]}|{available:false;reason:'source_unavailable'|'snapshot_limit'|'unreviewable_identity'|'unreviewable_date'|'read_failed'};
function sourceTokens(row:PilotIdentityProjection):{identity:Set<string>;marker:Set<string>}{
 if(!row||!id(row._id)||!slug(row.slug)||!bounded(row.name,220)||!bounded(row.shortName,40)||typeof row.status!=='string'||!statuses.has(row.status)||typeof row.isDeleted!=='boolean')throw new Error('Unreviewable canonical identity');
 const history=row.slugHistory;
 if(!Array.isArray(history)||history.length>100||history.some(h=>!h||typeof h!=='object'||Array.isArray(h)||Object.keys(h).length!==1||!slug(h.slug)))throw new Error('Unreviewable prior slug history');
 const aliases=row.aliases;
 if(!Array.isArray(aliases)||aliases.length>100||aliases.some(a=>!bounded(a,220)))throw new Error('Unreviewable legacy aliases');
 const identity=normalizedKeys([row.slug,row.name,row.shortName,...history.map(h=>h.slug),...aliases]);
 let marker=new Set<string>();
 if(Object.hasOwn(row,'sourceIdentityDraft')){
  if(!examSourceIdentityMatchesRecord(row.sourceIdentityDraft,row))throw new Error('Unreviewable stored source marker');
  const p=row.sourceIdentityDraft as {aliases:string[];normalizedIdentityKeys:string[];sourceFamilySlug:string};
  marker=normalizedKeys([...p.aliases,...p.normalizedIdentityKeys,p.sourceFamilySlug]);
 }
 return {identity,marker};
}
/** Compare complete bounded nontransactional snapshots only. Never return
 * stored names, IDs, marker data, other records or an apply clearance. */
export function compareExamPilotReadiness(exams:readonly PilotIdentityProjection[],dates:readonly PilotDateProjection[]):ExamPilotReadinessResult{
 if(!candidates)return {available:false,reason:'source_unavailable'};
 if(exams.length>EXAM_PILOT_IDENTITY_LIMIT||dates.length>EXAM_PILOT_DATE_LIMIT)return {available:false,reason:'snapshot_limit'};
 const ids=new Set<string>(),identityKeys=new Set<string>(),markerKeys=new Set<string>();
 try{
  for(const row of exams){
   if(!id(row._id)||ids.has(row._id))throw new Error('Unreviewable identity ID');
   ids.add(row._id);
   const {identity,marker}=sourceTokens(row);
   for(const k of identity)identityKeys.add(k);for(const k of marker)markerKeys.add(k);
  }
 }catch{return {available:false,reason:'unreviewable_identity'};}
 const dateIds=new Set<string>(),dateOwners=new Set<string>();
 for(const d of dates){
  if(!d||!id(d._id)||!id(d.exam)||dateIds.has(d._id))return {available:false,reason:'unreviewable_date'};
  dateIds.add(d._id);dateOwners.add(d.exam);
 }
 const rows=candidates.map(c=>{
  const reasons:Reason[]=[];
  if(ids.has(c.expectedExamId))reasons.push('expected_exam_id');
  if([...c.tokens].some(k=>identityKeys.has(k)))reasons.push('exact_current_identity_or_history');
  if([...c.tokens].some(k=>markerKeys.has(k)))reasons.push('reviewed_source_alias');
  if(dateOwners.has(c.expectedExamId)||c.expectedEventIds.some(v=>dateIds.has(v)))reasons.push('expected_exam_date_reference');
  return {slug:c.publicRow.slug,state:reasons.length?'blocked' as const:'no_checked_collision' as const,reasons};
 });
 const blocked=rows.filter(r=>r.state==='blocked').length;
 return {available:true,checkedExamDocuments:exams.length,checkedDateReferences:dates.length,blocked,noCheckedCollision:13-blocked,rows};
}
