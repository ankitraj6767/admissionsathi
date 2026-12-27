/** Offline source and synthetic-target review only. No DB connection, auth,
 * generic importer, apply token, mutation or publication entry point. */
import {createHash} from 'node:crypto';
import {readOfficialExamManifests,type OfficialExamRecord} from '../src/lib/official-exam-catalogue';
import review from '../data/verified/exam-identity-draft-readiness-r65.json';

const REVIEW_DIGEST='99f8a548921303379e091e6c976cc898ccebb519705e0c3b0dee5f50989154b1';
const hash=(value:string|Uint8Array)=>createHash('sha256').update(value).digest('hex');
const sorted=(v:unknown):unknown=>Array.isArray(v)?v.map(sorted):v&&typeof v==='object'?Object.fromEntries(Object.entries(v).sort(([a],[b])=>a<b?-1:a>b?1:0).map(([k,x])=>[k,sorted(x)])):v;
const digest=(v:unknown)=>hash(JSON.stringify(sorted(v)));
const norm=(v:string)=>v.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
const bounded=(v:unknown,n:number):v is string=>typeof v==='string'&&v===v.trim()&&v.length>0&&v.length<=n;
const slug=(v:unknown):v is string=>bounded(v,140)&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
const id=(v:unknown):v is string=>typeof v==='string'&&/^[a-f0-9]{24}$/.test(v);
const statuses=new Set(['draft','in_review','scheduled','published','archived']);
const retired=norm('dpu-gbsrc-entrance'),dpu=norm('dpu-aie-test');
const escape=(v:string|number)=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
function keys(values:readonly string[]){
 const out=new Set(values.map(norm));
 if(out.has(''))throw new Error('Empty normalized identity token');
 if(out.has(retired)||out.has(dpu)){out.add(retired);out.add(dpu);}
 return [...out].sort();
}
function rowKeys(row:OfficialExamRecord){return keys([row.slug,row.name,row.shortName,...row.aliases]);}
function rowHash(row:OfficialExamRecord){const {cohort:_,reviewedOn:__,...literal}=row;return digest(literal);}
function candidateId(row:OfficialExamRecord){return hash('exam-cohort-'+row.cohort+'|'+row.slug).slice(0,24);}
type Proof={schemaVersion:1;sourceFamilySlug:string;sourceCohort:number;sourceManifestSha256:string;sourceRowSha256:string;reviewedOn:string;edition:number;issuerIdentityUrl:string;issuerWebsite:string;aliases:string[];normalizedIdentityKeys:string[];provenanceDigest:string};
function proposal(row:OfficialExamRecord,pin:{sourceRowSha256:string;manifestSha256:string;expectedExamId:string}){
 const proofWithoutDigest={schemaVersion:1 as const,sourceFamilySlug:row.slug,sourceCohort:row.cohort,sourceManifestSha256:pin.manifestSha256,sourceRowSha256:pin.sourceRowSha256,reviewedOn:row.reviewedOn,edition:row.examYear,issuerIdentityUrl:row.identitySource,issuerWebsite:row.officialWebsite,aliases:[...row.aliases],normalizedIdentityKeys:rowKeys(row)};
 const proof:Proof={...proofWithoutDigest,provenanceDigest:digest(proofWithoutDigest)};
 // Structure stays in proposal envelope, NOT a property persisted in current
 // Exam model (which has no durable structured source identity field).
 const overviewHtml='<p>'+escape(row.purpose)+'</p><p>Reviewed issuer edition '+row.examYear+'; this source does not establish current registration, frequency, fee, eligibility, seats or institutional acceptance. Source family '+escape(row.slug)+' · cohort '+row.cohort+' · reviewed '+escape(row.reviewedOn)+' · source-row SHA-256 '+pin.sourceRowSha256+'. <a href="'+escape(row.identitySource)+'" rel="noopener noreferrer">Official identity source</a>. <a href="'+escape(row.officialWebsite)+'" rel="noopener noreferrer">Official issuer portal</a>.</p>';
 if(overviewHtml.length>40000)throw new Error('Draft overview exceeds schema');
 const document={_id:pin.expectedExamId,name:row.name,shortName:row.shortName,slug:row.slug,slugHistory:[],conductingBody:row.conductingBody,level:row.level,category:row.category,mode:[...row.mode],officialWebsite:row.officialWebsite,examYear:row.examYear,overviewHtml,relatedCourses:[],relatedCategories:[],acceptedByCollegeCount:0,predictorEnabled:false,faqs:[],highlights:[],isFeatured:false,isTrending:false,displayOrder:1000,viewCount:0,status:'in_review' as const,isDeleted:false,__v:0};
 return {document,proposedStructuredProvenance:proof,scope:row.examYear===2027?'ISSUER_LISTED_2027_NOT_OPEN_CLAIM':'HISTORICAL_SOURCE_ONLY_SCHEMA_TEST',publication:'not_authorized' as const};
}
type Proposal=ReturnType<typeof proposal>;
const freeze=(v:unknown)=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}};
type Verified={sourceDigest:string;sourceIndexDigest:string;rows:Proposal[];pilot13:string[];candidateSlugs:string[];sourceCounts:typeof review.sourceCounts};
const verified=new WeakSet<Verified>();

/** Input must be all 46 exact byte-pinned issuer manifests in cohort order,
 * validated by the production *source catalogue* adapter (not DB models). */
export function verifyOfflineR65SourceInventory(files:readonly Uint8Array[],manifest:unknown=review):Verified{
 if(!manifest||typeof manifest!=='object'||Array.isArray(manifest))throw new Error('Exact offline source review required');
 const {offlineReviewDigest,...payload}=manifest as typeof review;
 if(offlineReviewDigest!==REVIEW_DIGEST||digest(payload)!==REVIEW_DIGEST)throw new Error('Source review digest differs');
 const m=manifest as typeof review;
 if(m.mode!=='OFFLINE_R65_SOURCE_IDENTITY_READINESS_NOT_APPLY'||m.schemaVersion!==1||files.length!==46||m.sourceManifestDigests.length!==46||m.candidates.length!==295||m.pilot13.length!==13)throw new Error('Incomplete R65 reviewed scope');
 const literalRows:Record<string,unknown>[]=[];
 const inputs=files.map((raw,i)=>{
  const p=m.sourceManifestDigests[i]!;
  if(p.cohort!==i+1||p.manifest!==`exam-identities-cohort-${i+1}.json`||hash(raw)!==p.sha256)throw new Error('Exact source bytes differ');
  const v=JSON.parse(Buffer.from(raw).toString('utf8'));
  if(!Array.isArray(v.exams)||v.exams.length!==p.rowCount||v.reviewedOn!==p.reviewedOn)throw new Error('Source inventory accounting differs');
  literalRows.push(...v.exams as Record<string,unknown>[]);return v as unknown;
 });
 const source=readOfficialExamManifests(inputs);
 const ids=new Set<string>(),tokens=new Map<string,string>();
 const index=source.map((row,i)=>{
  if(!slug(row.slug)||!bounded(row.name,220)||!bounded(row.shortName,40)||!bounded(row.conductingBody,200)||new Set(row.mode).size!==row.mode.length)throw new Error('Invalid literal canonical identity shape');
  const expectedExamId=candidateId(row);
  if(ids.has(expectedExamId))throw new Error('Deterministic canonical ID collision');ids.add(expectedExamId);
  for(const key of rowKeys(row)){const other=tokens.get(key);if(other&&other!==row.slug)throw new Error('Exact source alias collision');tokens.set(key,row.slug);}
  const literal=literalRows[i];
  if(!literal||literal.slug!==row.slug)throw new Error('Source row order differs');
  const literalDigest=digest(literal);
  // The reviewed source adapter trims strings. Exactly one historical source
  // purpose has surrounding whitespace; keep its literal raw digest, not a
  // manufactured amended row. Any other parsed vs literal difference stops.
  if(literalDigest!==rowHash(row)&&!(row.slug==='ap-deecet'&&typeof literal.purpose==='string'&&literal.purpose.trim()===row.purpose&&digest({...literal,purpose:row.purpose})===rowHash(row)))throw new Error('Source adapter changed a literal row');
  return {slug:row.slug,cohort:row.cohort,reviewedOn:row.reviewedOn,examYear:row.examYear,sourceRowSha256:literalDigest,manifestSha256:m.sourceManifestDigests[row.cohort-1]!.sha256,expectedExamId};
 });
 const expectedCandidates=index.filter(p=>p.examYear===2027).map(p=>({...p,proposedStatus:'in_review',publication:'not_authorized'}));
 const pilot=source.filter(r=>r.examYear===2027&&['National','State'].includes(r.level)&&r.mode.length>0).map(r=>r.slug);
 if(source.length!==1003||ids.size!==1003||tokens.size!==2336||source.some(r=>r.slug==='dpu-gbsrc-entrance')||tokens.get(retired)!=='dpu-aie-test'||tokens.get(dpu)!=='dpu-aie-test'||
    source.find(r=>r.slug==='dpu-aie-test')?.events.length!==2||
    digest(index)!==m.sourceIndexDigest||digest(expectedCandidates)!==digest(m.candidates)||digest(pilot)!==digest(m.pilot13)||
    source.reduce((n,r)=>n+r.events.length,0)!==1939||source.reduce((n,r)=>n+r.courseLinks.length,0)!==294||source.reduce((n,r)=>n+r.institutionReferences.length,0)!==838)throw new Error('Source identity/alias/scope drift');
 const output={sourceDigest:REVIEW_DIGEST,sourceIndexDigest:m.sourceIndexDigest,rows:source.map((r,i)=>proposal(r,index[i]!)),pilot13:[...pilot],candidateSlugs:expectedCandidates.map(r=>r.slug),sourceCounts:{...m.sourceCounts}};
 freeze(output);verified.add(output);return output;
}
type StoredFixtureIdentity={_id:string;name:string;shortName:string;slug:string;slugHistory:{slug:string}[];aliases?:string[];storedSourceIdentityKeys?:string[];status:string;isDeleted:boolean};
export type ExamIdentityFixture={mode:'SYNTHETIC_FIXTURE_ONLY_NOT_LIVE';complete:true;exams:StoredFixtureIdentity[];orphanExpectedExamIds:string[]};
function projectedKeys(row:StoredFixtureIdentity){
 if(!row||typeof row!=='object'||Array.isArray(row)||Object.keys(row).some(k=>!['_id','name','shortName','slug','slugHistory','aliases','storedSourceIdentityKeys','status','isDeleted'].includes(k))||
    !id(row._id)||!slug(row.slug)||!bounded(row.name,220)||!bounded(row.shortName,40)||!statuses.has(row.status)||typeof row.isDeleted!=='boolean'||
    !Array.isArray(row.slugHistory)||row.slugHistory.some(h=>!h||Object.keys(h).length!==1||!slug(h.slug))||
    (row.aliases!==undefined&&(!Array.isArray(row.aliases)||row.aliases.some(a=>!bounded(a,220))))||
    (row.storedSourceIdentityKeys!==undefined&&(!Array.isArray(row.storedSourceIdentityKeys)||row.storedSourceIdentityKeys.some(k=>!bounded(k,220)||norm(k)!==k))))throw new Error('Unreviewable synthetic projected identity');
 return keys([row.slug,row.name,row.shortName,...row.slugHistory.map(h=>h.slug),...(row.aliases??[]),...(row.storedSourceIdentityKeys??[])]);
}
export function emptyOfflineExamFixture():ExamIdentityFixture{return {mode:'SYNTHETIC_FIXTURE_ONLY_NOT_LIVE',complete:true,exams:[],orphanExpectedExamIds:[]};}
/** An all-or-none proposal on explicitly synthetic projected data. The only two
 * selections are the fixed 295 issuer-listed candidates or the fixed pilot13;
 * no selector for historical rows. Nothing is an actual apply digest. */
export function planSyntheticR65Drafts(source:Verified,fixture:ExamIdentityFixture,selection:'issuerListed2027'|'pilot13'){
 if(!verified.has(source)||source.sourceDigest!==REVIEW_DIGEST||!fixture||fixture.mode!=='SYNTHETIC_FIXTURE_ONLY_NOT_LIVE'||fixture.complete!==true||!Array.isArray(fixture.exams)||fixture.exams.length>20000||
    !Array.isArray(fixture.orphanExpectedExamIds)||fixture.orphanExpectedExamIds.some(v=>!id(v)||!source.rows.some(r=>r.document._id===v))||
    (selection!=='issuerListed2027'&&selection!=='pilot13'))throw new Error('Complete synthetic fixture and exact reviewed source required');
 const existingIds=new Set<string>(),existingKeys=new Set<string>();
 for(const row of fixture.exams){if(existingIds.has(row._id))throw new Error('Duplicate projected existing ID');existingIds.add(row._id);for(const k of projectedKeys(row))existingKeys.add(k);}
 const selected=new Set(selection==='pilot13'?source.pilot13:source.candidateSlugs);
 const rows=source.rows.filter(r=>selected.has(r.document.slug));
 const blocked=rows.flatMap(r=>existingIds.has(r.document._id)||r.proposedStructuredProvenance.normalizedIdentityKeys.some(k=>existingKeys.has(k))?[{sourceSlug:r.document.slug,reason:'existing_id_or_exact_alias_collision'}]:fixture.orphanExpectedExamIds.includes(r.document._id)?[{sourceSlug:r.document.slug,reason:'orphan_reference_collision'}]:[]);
 const result={mode:'OFFLINE_SYNTHETIC_PLAN_NOT_APPLY_DIGEST',sourceDigest:source.sourceDigest,fixtureDigest:digest(fixture),selection,proposed:blocked.length?[]:rows,blocked,publication:'not_authorized',noDatabaseOperations:true,requiresStructuredProvenanceAndAdminReview:true};
 return {...result,offlineFixtureDigest:digest(result)};
}
