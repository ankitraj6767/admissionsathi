/**
 * Exact UGC source snapshot -> identity-only College candidates.
 * Defaults to live read-only preview, with a bounded reviewed batch.
 * An apply requires an exact preview digest and unique private backup and
 * only inserts in_review records. No existing profile is updated or published.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { MongoClient, ObjectId, BSON } from 'mongodb';
import { backupCollegeSnapshot } from './import-verified-colleges.mjs';
import * as ugcRegistryModule from '../src/lib/ugc-registry-data.ts';
const { UGC_REGISTRY_SOURCE, getUgcRegistrySourceRows, getUgcRegistrySourceRecord, safeUgcListedWebsite } = ugcRegistryModule.default ?? ugcRegistryModule;
import {buildUgcIntakeHandoff} from '../src/lib/admin/ugc-intake-handoff.mjs';
import {buildUgcSourcePolicy,buildUgcCollisionIndex,checkUgcCandidate,advanceUgcCollisionIndex,ugcCandidateSourceNote} from '../src/lib/admin/ugc-intake-policy.mjs';

const hash = value=>createHash('sha256').update(value).digest('hex');
const encode=value=>BSON.EJSON.stringify(value,{relaxed:false});
const read=file=>JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8').replace(/^\uFEFF/,''));
const knownFiles=['nirf-2025-cohort.json',...Array.from({length:4},(_,i)=>'nirf-2025-cohort-'+(i+2)+'.json'),...Array.from({length:6},(_,i)=>'official-institution-identities-'+(i+1)+'.json'),'official-nongovernment-institution-identities-1.json'];
const prior=knownFiles.flatMap(file=>read(file).institutions.map(r=>({...r,evidenceFile:file})));
const sourcePolicy=buildUgcSourcePolicy(prior,safeUgcListedWebsite);
export const sourcePostalCity=sourcePolicy.sourcePostalCity;
export function validateUgcRegistrySnapshot(){
  if(UGC_REGISTRY_SOURCE.retrievedOn>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))throw new Error('Future source retrieval date');
  const rows=getUgcRegistrySourceRows();
  for(const part of UGC_REGISTRY_SOURCE.parts){
    if(!/^(colleges|universities)-\d{2}\.json$/.test(part.file))throw new Error('Unexpected source part');
    const bytes=readFileSync(new URL('../data/verified/ugc-registry/'+part.file,import.meta.url));
    if(hash(bytes)!==part.sha256||JSON.parse(bytes.toString('utf8')).length!==part.count)throw new Error('UGC source part integrity mismatch: '+part.file);
  }
  if(rows.filter(r=>r.kind==='college').length!==1500||rows.filter(r=>r.kind==='university').length!==1307)throw new Error('Snapshot count drift');
  return rows;
}
export function preparedUgcCandidates(){return sourcePolicy.preparedUgcCandidates(validateUgcRegistrySnapshot());}
const affected=['colleges'];
const snapshotNames=['colleges','states','cities','rankings'];
const summaryReason=rows=>Object.fromEntries([...new Set(rows.map(r=>r.reason))].sort().map(reason=>[reason,rows.filter(r=>r.reason===reason).length]));
export function planUgcCanonicalIdentities(docs,limit=50){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw new Error('Batch limit must be 1–100');
  for(const key of snapshotNames)if(!Array.isArray(docs[key]))throw new Error('Incomplete snapshot');
  const {candidates,sourceOnly}=preparedUgcCandidates(),skipped=[],eligible=[],now=new Date(0);
  const index=buildUgcCollisionIndex(docs);
  for(const candidate of candidates){
    const {row,city,ownership,website}=candidate;
    const result=checkUgcCandidate(candidate,docs,index);
    const {reason,state,place,collegeSlug}=result;
    const id=new ObjectId(result.id);
    if(reason){skipped.push({sourceId:row.sourceId,name:row.name,reason});continue;}
    const {sourceUrl,note}=ugcCandidateSourceNote(row,UGC_REGISTRY_SOURCE);
    const year=row.kind==='college'&&/^\d{4}$/.test(row.established)&&Number(row.established)>=1800&&Number(row.established)<=2026?Number(row.established):undefined;
    const profile={_id:id,name:row.name,slug:collegeSlug,aliases:[],slugHistory:[],description:'Identity listed in the UGC public registry on '+UGC_REGISTRY_SOURCE.retrievedOn+'. Address, ownership and statutory table listing are as recorded; independently verify any current programme or admission claim.',
      gallery:[],state:state._id,stateName:state.name,city:place._id,cityName:place.name,address:row.address,pincode:city.pin,ownership,
      ...(year?{establishedYear:year}:{}),...(row.kind==='college'?{affiliatedTo:row.affiliation}:{universityType:row.universityType}),
      approvals:[],accreditation:[],categories:[],courses:[],examsAccepted:[],studyModes:[],
      feeRange:{currency:'INR'},ranking:{},rating:{count:0},placement:{topRecruiters:[]},facilities:[],contact:website?{website}:{},
      faqs:[],highlights:[],isFeatured:false,isTrending:false,isVerified:false,isSponsored:false,displayOrder:1000,viewCount:0,compareCount:0,savedCount:0,leadCount:0,
      status:'in_review',isDeleted:false,dataSourceNote:note,createdAt:now,updatedAt:now};
    const match={sourceId:row.sourceId,sourceRow:row.sourceRow,sourceUrl,name:row.name,city:city.city,state:city.state,addressAtom:city.addressAtom,cityEvidenceFile:city.cityEvidenceFile,cityEvidenceSource:city.cityEvidenceSource,ownership,website,profile};
    eligible.push(match);advanceUgcCollisionIndex(index,result);
  }
  return {sourceRows:sourceOnly.length+candidates.length,sourceOnly:summaryReason(sourceOnly),sourceCandidateCount:candidates.length,eligibleCount:eligible.length,skipped:summaryReason(skipped),skippedDetails:skipped,selected:eligible.slice(0,limit),limit};
}
const projectionFields={colleges:['_id','name','shortName','aliases','slug','stateName','cityName','contact','dataSourceNote','status','isDeleted'],states:['_id','name','slug','code','status'],cities:['_id','name','slug','state','stateName','status'],rankings:['_id','college','collegeName','status']};
export function ugcRegistryDigest(plan,docs,database){
  const selectedSnapshot=Object.fromEntries(snapshotNames.map(n=>[n,docs[n].map(r=>Object.fromEntries(projectionFields[n].filter(k=>r[k]!==undefined).map(k=>[k,r[k]])))]));
  return hash(encode({version:1,database,source:UGC_REGISTRY_SOURCE,plan,snapshot:selectedSnapshot}));
}
async function readSnapshot(db,session){const docs={};for(const n of snapshotNames)docs[n]=await db.collection(n).find({},{session}).sort({_id:1}).toArray();return docs;}
// Exact selector is an independent read-only mode. Keeping the original batch
// path unchanged protects its historical plan, digest and apply semantics.
const EXACT_PREVIEW_CAP=20_000;
const selectorRequested=args=>args.some(a=>a.startsWith('--source-kind')||a.startsWith('--source-id'));
export function parseUgcExactPreviewArgs(args){
  const values=new Map();
  for(const arg of args){
    if(arg==='--validate-only'){if(values.has('validate-only'))throw new Error('Duplicate exact-preview flag');values.set('validate-only',true);continue;}
    const match=/^--(source-kind|source-id|database)=(.+)$/.exec(arg);
    if(!match||values.has(match[1]))throw new Error('Exact source preview is read-only; unsupported, duplicate or apply flag');
    values.set(match[1],match[2]);
  }
  const kind=values.get('source-kind'),sourceId=values.get('source-id'),database=values.get('database');
  if((kind!=='college'&&kind!=='university')||typeof sourceId!=='string'||!getUgcRegistrySourceRecord(kind,sourceId))throw new Error('Exact source type and ID must match a current snapshot row');
  const validateOnly=values.has('validate-only');
  if(validateOnly&&database!==undefined||!validateOnly&&(!database||!/^[A-Za-z0-9_-]+$/.test(database)))throw new Error('Choose offline --validate-only or an explicit database for read-only collision preview');
  return {kind,sourceId,database,validateOnly};
}
export function selectUgcExactSourceReview(kind,sourceId){
  const row=getUgcRegistrySourceRecord(kind,sourceId);
  if(!row)throw new Error('Exact source type and ID must match a current snapshot row');
  const {candidates,sourceOnly}=preparedUgcCandidates();
  const candidate=candidates.find(c=>c.row.sourceId===sourceId)??null;
  const sourceBlocker=sourceOnly.find(c=>c.sourceId===sourceId)?.reason??null;
  if(Boolean(candidate)===Boolean(sourceBlocker))throw new Error('Inconsistent source policy result');
  return {row,candidate,sourceBlocker};
}
const exactProjection={
  colleges:['_id','name','shortName','aliases','slug','cityName','stateName','contact.website','dataSourceNote'],
  states:['_id','name','status'],
  cities:['_id','name','state','stateName','status'],
  rankings:['_id','collegeName'],
};
function exactProjectedSnapshot(docs){
  return Object.fromEntries(snapshotNames.map(name=>[name,docs[name].map(row=>{
    const projected=Object.fromEntries(exactProjection[name].filter(k=>k!=='contact.website'&&row[k]!==undefined).map(k=>[k,row[k]]));
    if(name==='colleges'&&row.contact?.website!==undefined)projected.contact={website:row.contact.website};
    return projected;
  }).sort((a,b)=>String(a._id).localeCompare(String(b._id)))]));
}
/** Public source handoff plus a non-apply review digest. Private projection
 * values can inform checks/hash but never enter this returned report. */
export function ugcExactSourcePreview(review,{docs,database}={}){
  const handoff=buildUgcIntakeHandoff(review,UGC_REGISTRY_SOURCE);
  if(!review.candidate)return {mode:'exact-source-read-only',readOnly:true,collisionSnapshotComplete:false,handoff,collisionReview:{state:'source_only',blocker:review.sourceBlocker,reviewDigest:null}};
  if(docs===undefined)return {mode:'exact-source-read-only',readOnly:true,collisionSnapshotComplete:false,handoff,collisionReview:{state:'not_checked',blocker:null,reviewDigest:null}};
  if(!docs||snapshotNames.some(name=>!Array.isArray(docs[name])||docs[name].length>EXACT_PREVIEW_CAP))return {mode:'exact-source-read-only',readOnly:true,collisionSnapshotComplete:false,handoff,collisionReview:{state:'unavailable',blocker:null,reviewDigest:null}};
  if(typeof database!=='string'||!/^[A-Za-z0-9_-]+$/.test(database))throw new Error('Explicit database scope is required for collision review digest');
  const snapshot=exactProjectedSnapshot(docs);
  const checked=checkUgcCandidate(review.candidate,snapshot,buildUgcCollisionIndex(snapshot));
  const blocker=checked.reason??null;
  const state=blocker?'protected':'reviewable';
  const reviewDigest=hash(encode({version:'ugc-exact-preview-v1',database,sourceDigest:handoff.sourceDigest,state,blocker,snapshot}));
  return {mode:'exact-source-read-only',readOnly:true,collisionSnapshotComplete:true,handoff,collisionReview:{state,blocker,reviewDigest}};
}
async function readExactCollisionSnapshot(db,session){
  const docs={};
  for(const name of snapshotNames){
    const projection=Object.fromEntries(exactProjection[name].map(k=>[k,1]));
    docs[name]=await db.collection(name).find({},{session,projection,maxTimeMS:5000}).sort({_id:1}).limit(EXACT_PREVIEW_CAP+1).toArray();
    if(docs[name].length>EXACT_PREVIEW_CAP)return null;
  }
  return docs;
}
async function runUgcExactPreview(args){
  const selection=parseUgcExactPreviewArgs(args);
  const review=selectUgcExactSourceReview(selection.kind,selection.sourceId);
  if(selection.validateOnly||!review.candidate){console.log(JSON.stringify(ugcExactSourcePreview(review),null,2));return;}
  // Do not print a connection error or raw MongoDB docs in exact selector mode.
  // This branch has no insert/update/delete/index/backup/apply operation.
  if(!process.env.MONGODB_URI)throw new Error('An explicit temporary MONGODB_URI is required for read-only collision preview');
  let client;
  try{
    client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
    await client.connect();
    const session=client.startSession();
    try{
      session.startTransaction({readConcern:{level:'snapshot'},readPreference:'primary'});
      const docs=await readExactCollisionSnapshot(client.db(selection.database),session);
      const report=ugcExactSourcePreview(review,{docs,database:selection.database});
      await session.abortTransaction();
      console.log(JSON.stringify(report,null,2));
    }finally{if(session.inTransaction())await session.abortTransaction();await session.endSession();}
  }catch{throw new Error('Exact source collision preview unavailable; no write attempted');}
  finally{if(client)try{await client.close();}catch{throw new Error('Exact source collision preview cleanup failed; no write attempted');}}
}
async function main(){
  const args=process.argv.slice(2),get=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
  if(selectorRequested(args)){await runUgcExactPreview(args);return;}
  if(args.some(a=>!/^--(?:database|backup-dir|expect-digest|limit)=/.test(a)&&!['--apply','--validate-only'].includes(a)))throw new Error('Unknown CLI flag');
  const apply=args.includes('--apply');
  if(args.includes('--validate-only')){
    if(apply)throw new Error('Cannot combine validate-only with apply');
    const {candidates,sourceOnly}=preparedUgcCandidates();
    console.log(JSON.stringify({mode:'validate-only',databaseConnected:false,sourceRecords:UGC_REGISTRY_SOURCE.selectedCounts,sourceCandidateCount:candidates.length,sourceOnly:summaryReason(sourceOnly),candidateKinds:{colleges:candidates.filter(c=>c.row.kind==='college').length,universities:candidates.filter(c=>c.row.kind==='university').length}},null,2));return;
  }
  const database=get('database'),backupDir=get('backup-dir'),expectDigest=get('expect-digest'),limit=Number(get('limit')??50);
  if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit database and temporary MONGODB_URI required');
  if(apply&&(!backupDir||!expectDigest||!/^[a-f0-9]{64}$/.test(expectDigest)))throw new Error('Apply requires reviewed digest and unique private backup outside repository');
  const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
  try{
    await client.connect();const db=client.db(database),session=client.startSession();
    try{
      session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
      const docs=await readSnapshot(db,session),plan=planUgcCanonicalIdentities(docs,limit),digest=ugcRegistryDigest(plan,docs,database);
      const summary={mode:apply?'apply':'dry-run',database,digest,sourceRows:plan.sourceRows,sourceOnly:plan.sourceOnly,sourceCandidateCount:plan.sourceCandidateCount,eligibleCount:plan.eligibleCount,skipped:plan.skipped,selectedCount:plan.selected.length,selected:plan.selected.map(({profile,...rest})=>({...rest,slug:profile.slug,status:profile.status}))};
      if(!apply){await session.abortTransaction();console.log(JSON.stringify(summary,null,2));return;}
      if(digest!==expectDigest)throw new Error('Snapshot or batch changed; re-preview and review');
      if(!plan.selected.length){await session.abortTransaction();console.log(JSON.stringify({...summary,verifiedInserted:false},null,2));return;}
      const backup=backupCollegeSnapshot(backupDir,database,docs,digest),now=new Date();
      const entries=plan.selected.map(r=>({...r.profile,createdAt:now,updatedAt:now}));
      const result=await db.collection(affected[0]).insertMany(entries,{session,ordered:true});
      if(result.insertedCount!==entries.length)throw new Error('Unexpected insert count');
      await session.commitTransaction();
      const count=await db.collection('colleges').countDocuments({_id:{$in:entries.map(r=>r._id)},status:'in_review',isDeleted:false,isVerified:false});
      if(count!==entries.length)throw new Error('Postcommit verification mismatch; inspect backup and committed state');
      console.log(JSON.stringify({...summary,verifiedInserted:true,backup,publishedCount:0},null,2));
    }finally{if(session.inTransaction())await session.abortTransaction();await session.endSession();}
  }finally{await client.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(e=>{
  console.error('UGC registry identity import did not complete. '+String(e?.message??'Unknown error').replace(/mongodb(?:\+srv)?:\/\/[^\s'"]+/gi,'[redacted database connection]'));process.exitCode=1;
});
