import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, join, dirname, sep, basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MongoClient, BSON } from 'mongodb';
import profileLib from '../src/lib/nmc-pg-profile-evidence.ts';
import matrixLib from '../src/lib/nmc-pg-programme-matrix.ts';
import identityLib from '../src/lib/reviewed-institution-identity.ts';
const {reviewedInstitutionNames,matchesReviewedInstitutionIdentity}=identityLib;
const { validateNmcPgProfileEvidence }=profileLib;
const { validateNmcPgMatrix }=matrixLib;
const hash=s=>createHash('sha256').update(s).digest('hex');
const ejson=v=>BSON.EJSON.stringify(v,{relaxed:false});
const sameId=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const norm=s=>String(s??'').normalize('NFKC').trim().replace(/\s+/g,' ').toLowerCase();
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const root=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
export const COLLECTION='officialmedicalpgprogrammereferences';
const sourceUrl='https://nmc.org.in/whats-new/download/1884';
const medicalMatrixDigest='756f663af7098c0b5105b4466e325963e80fa31fa7ce9cd6cf44cf78734798f8';
const profileDigest='4a8f3ef517618d58d5617b9738535bb4a4b6c6854aeafe060e35c50469979619';
const canonicalPaths=['data/verified/nirf-2025-cohort.json',...[2,3,4,5].map(n=>'data/verified/nirf-2025-cohort-'+n+'.json'),
 ...[1,2,3,4,5].map(n=>'data/verified/official-institution-identities-'+n+'.json')];
const canonical=canonicalPaths.flatMap(path=>read(path).institutions);
const rawProfile=read('data/verified/nmc-pg-profile-evidence-2026-27.json');
const rawMatrix=read('data/verified/nmc-pg-programme-matrix-2026-27.json');
const expectedCounts={'TN/008/P/4':27,'UP/048/G/1':27,'MN/003/G/1':25,'ML/001/G/1':15,'PG/UP/06/G/1':11};

export function validateReviewedReferences(profileData,matrixData){
 if(hash(JSON.stringify(profileData))!==profileDigest||hash(JSON.stringify(matrixData))!==medicalMatrixDigest)
   throw new Error('Pinned NMC profile or full source matrix digest differs');
 const profile=validateNmcPgProfileEvidence(profileData), matrix=validateNmcPgMatrix(matrixData);
 const seenIds=new Set(),seenSerials=new Set();
 for(const g of profile.profiles){
  const i=g.identity,matches=canonical.filter(c=>c.sourceId===i.sourceId);
  if(matches.length!==1||seenIds.has(i.sourceId)||g.rows.length!==expectedCounts[i.code])throw new Error('Canonical NMC source profile missing, ambiguous or count differs');
  const c=matches[0];
  const marker=c.rankingSource?'('+c.sourceId+'): '+c.rankingSource+'.':'Official institution identity ('+c.sourceId+'): '+c.governmentSource+'. Campus: '+c.locationSource+'.';
  if(i.name!==c.name||i.city!==c.city||i.state!==c.state||i.ownership!==c.ownership||i.website!==c.website||i.exactSourceMarker!==marker)
    throw new Error('Canonical NMC source identity fingerprint differs');
  const sourceIdentity=matrix.profileMatches.filter(x=>x.sourceId===i.sourceId);
  if(sourceIdentity.length!==1||JSON.stringify(sourceIdentity[0])!==JSON.stringify(i))throw new Error('NMC reviewed crosswalk differs');
  const sourceInstitution=matrix.institutions[i.sourceInstitutionIndex];
  if(sourceInstitution[0]!==i.code||sourceInstitution[1]!==g.sourceInstitution||
     matrix.institutions.filter(x=>x[0]===i.code).length!==1)throw new Error('NMC issuer campus identity differs');
  const actual=matrix.records.filter(r=>r[2]===i.sourceInstitutionIndex).map(([serial,page,,p,t,seats])=>({serial,page,programme:matrix.programmes[p],type:matrix.courseTypes[t],seats}));
  if(JSON.stringify(actual)!==JSON.stringify(g.rows))throw new Error('NMC profile subset does not match all exact source rows');
  for(const r of g.rows){if(seenSerials.has(r.serial))throw new Error('Duplicate NMC source serial');seenSerials.add(r.serial);}
  seenIds.add(i.sourceId);
 }
 if(seenIds.size!==5||seenSerials.size!==105)throw new Error('Unexpected NMC draft coverage');
 return profile;
}
const reviewed=validateReviewedReferences(rawProfile,rawMatrix);
export const reviewedProfiles=structuredClone(reviewed.profiles);
function candidateCollege(colleges,i){
 // Exact source marker or normalized exact name/state catches duplicate stale/archived options.
 const options=colleges.filter(c=>(reviewedInstitutionNames(i).some(name=>norm(c.name)===norm(name))&&norm(c.stateName)===norm(i.state))||
  (typeof c.dataSourceNote==='string'&&c.dataSourceNote.includes('('+i.sourceId+')')));
 if(options.length!==1)return {reason:options.length?'Ambiguous institutional identity':'Exact institutional identity missing'};
 const c=options[0];if(!c._id||c.status!=='published'||c.isDeleted!==false||!matchesReviewedInstitutionIdentity(c,i,i.exactSourceMarker))return {reason:'Published source fingerprint differs'};
 return {college:c};
}
function courseReviewCandidate(docs,r,college){
 // ONLY broad speciality exact source titles, exact published medical PG Course.
 // Diploma taxonomy is ambiguous and not mapped. Candidates never enter draft docs.
 if(r.type!=='Broad Speciality')return null;
 const options=docs.courses.filter(c=>norm(c.name)===norm(r.programme));
 if(options.length!==1)return null;
 const c=options[0],cats=docs.coursecategories.filter(x=>sameId(x._id,c.category)||x.slug==='medical');
 if(c.name!==r.programme||c.level!=='Postgraduate'||c.status!=='published'||c.isDeleted!==false||!c.slug||
    cats.length!==1||cats[0].slug!=='medical'||cats[0].status!=='active'||!sameId(c.category,cats[0]._id)||c.categoryName!==cats[0].name)return null;
 const relations=docs.collegecourses.filter(x=>sameId(x.college,college._id)&&sameId(x.course,c._id));
 return {sourceSerial:r.serial,exactCourseName:c.name,courseSlug:c.slug,existingRelations:relations.length,
   existingActiveRelations:relations.filter(x=>x.status==='active').length,reviewOnly:true};
}
const normalizeRecord=r=>Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
const sameRecord=(a,b)=>ejson(normalizeRecord(a))===ejson(normalizeRecord(b));

/** No canonical course or relation mutation. Only drafts with an exact published college anchor. */
export function planNmcPgReferences(docs){
 const insert=[],unchanged=[],conflicts=[],blockedProfiles=[],courseReviewCandidates=[],prepared=[];
 const existing=new Map();for(const r of docs.registry){
    if(existing.has(String(r._id)))throw new Error('Duplicate existing draft key');existing.set(String(r._id),r);
 }
 for(const g of reviewed.profiles){
  const i=g.identity,res=candidateCollege(docs.colleges,i);
  if(!res.college){blockedProfiles.push({sourceId:i.sourceId,sourceCollegeCode:i.code,expectedRows:g.rows.length,reason:res.reason});continue;}
  for(const r of g.rows){
   const row={
    _id:'nmc-pg-2026-11-06:'+r.serial,kind:'official-medical-pg-programme-reference',reviewState:'draft',
    issuer:'National Medical Commission',sourceUrl,sourcePdfPage:r.page,sourceSerial:r.serial,sourcePdfSha256:reviewed.sourcePdfSha256,
    reviewedMatrixSha256:medicalMatrixDigest,reviewedProfileSha256:profileDigest,sourcePublishedOn:reviewed.asOf,sourceReviewedOn:'2026-12-27',
    academicCycle:'2026–27',sourceInstitutionCode:i.code,sourceInstitutionName:g.sourceInstitution,sourceProgrammeName:r.programme,
    sourceCourseType:r.type,approvedIntakeSnapshot:r.seats,approvedIntakeAsOf:reviewed.asOf,
    canonicalInstitutionSourceId:i.sourceId,institutionReferenceCollegeId:res.college._id,
   };
   prepared.push(row);
   const old=existing.get(row._id);
   if(!old)insert.push(row);else if(sameRecord(old,row))unchanged.push(row._id);
   else conflicts.push({id:row._id,reason:'Existing draft differs; review manually, never overwrite'});
   const candidate=courseReviewCandidate(docs,r,res.college);
   if(candidate)courseReviewCandidates.push(candidate);
  }
 }
 // Dedicated collection may contain future source editions; never touch unrelated rows.
 const expected=new Set(reviewed.profiles.flatMap(g=>g.rows.map(r=>'nmc-pg-2026-11-06:'+r.serial)));
 for(const row of docs.registry)if(String(row._id).startsWith('nmc-pg-2026-11-06:')&&!expected.has(String(row._id)))
   conflicts.push({id:String(row._id),reason:'Unreviewed source-edition draft exists; preserve'});
 return {insert,unchanged,conflicts,blockedProfiles,courseReviewCandidates,summary:{
  reviewedProfiles:5,reviewedSourceRows:105,matchedProfiles:5-blockedProfiles.length,matchedSourceRows:prepared.length,
  exactPublishedCourseReviewCandidates:courseReviewCandidates.length,insert:insert.length,unchanged:unchanged.length,conflicts:conflicts.length,
  ready:blockedProfiles.length===0&&conflicts.length===0&&prepared.length===105,
 }};
}
const projection={
 registry:undefined,
 colleges:{_id:1,name:1,cityName:1,stateName:1,ownership:1,status:1,isDeleted:1,'contact.website':1,dataSourceNote:1},
 courses:{_id:1,name:1,slug:1,category:1,categoryName:1,level:1,status:1,isDeleted:1},
 coursecategories:{_id:1,slug:1,name:1,status:1},
 collegecourses:{_id:1,college:1,course:1,status:1},
};
async function readSnapshot(db,session){
 const docs={};
 for(const [key,p] of Object.entries(projection)){
  const collection=db.collection(key==='registry'?COLLECTION:key);
  docs[key]=await collection.find({}, {...(session?{session}:{}),...(p?{projection:p}:{})}).sort({_id:1}).toArray();
 }
 return docs;
}
export function digestNmcPgReferences(docs,plan,database){
 return hash(ejson({database,collection:COLLECTION,schemaVersion:1,medicalMatrixDigest,profileDigest,docs,plan}));
}
const outside=(parent,child)=>{const r=relative(parent,child);return r!==''&&(r==='..'||r.startsWith('..'+sep)||isAbsolute(r));};
function backupDrafts(folder,database,docs,plan,digest){
 const dir=resolve(folder),realParent=realpathSync(dirname(dir)),actual=join(realParent,basename(dir));
 if(!outside(root,actual))throw new Error('Private backup must be outside repository');
 mkdirSync(actual,{mode:0o700}); // must be new
 const rows={ 'registry-before.ejson':ejson(docs.registry), 'planned-insert-ids.json':JSON.stringify(plan.insert.map(r=>r._id)) };
 const manifest={database,collection:COLLECTION,digest,medicalMatrixDigest,profileDigest,files:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,hash(v)]))};
 for(const [name,body] of Object.entries({...rows,'manifest.json':JSON.stringify(manifest,null,2)})){
  const p=join(actual,name);writeFileSync(p,body,{flag:'wx',mode:0o600});
  if(readFileSync(p,'utf8')!==body)throw new Error('Backup verification failed: '+name);
 }
 return manifest;
}
export async function runNmcPgReferences({db,session,database,apply=false,expectDigest,backupDir}){
 if(apply&&(!/^[a-f0-9]{64}$/.test(expectDigest??'')||!backupDir))throw new Error('--apply requires reviewed digest and new private backup directory');
 try{
  session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
  const docs=await readSnapshot(db,session),plan=planNmcPgReferences(docs),digest=digestNmcPgReferences(docs,plan,database);
  const summary={database,collection:COLLECTION,mode:apply?'apply':'dry-run',digest,...plan.summary,
    blockedProfiles:plan.blockedProfiles,conflictDetails:plan.conflicts,courseReviewCandidates:plan.courseReviewCandidates};
  if(!apply){await session.abortTransaction();return summary;}
  if(digest!==expectDigest)throw new Error('Reviewed NMC draft plan changed; dry-run again');
  if(!plan.summary.ready)throw new Error('All five exact profiles and zero conflicts required before apply; no writes');
  if(!plan.insert.length){await session.abortTransaction();return {...summary,verifiedInserted:false};}
  const backup=backupDrafts(backupDir,database,docs,plan,digest);
  const result=await db.collection(COLLECTION).insertMany(plan.insert,{ordered:true,session});
  if(result.insertedCount!==plan.insert.length)throw new Error('Unexpected draft insertion count');
  await session.commitTransaction(); // never auto-retry ambiguous commit
  const post=await readSnapshot(db),verified=planNmcPgReferences(post);
  if(!verified.summary.ready||verified.summary.insert!==0||verified.summary.unchanged!==105)
    throw new Error('Post-commit draft or institutional source identity differs; operator review required');
  return {...summary,verifiedInserted:true,backup};
 }catch(err){if(session.inTransaction())await session.abortTransaction();throw err;}
}
async function main(){
 const args=process.argv.slice(2);
 if(args.some(a=>!/^--(?:database|expect-digest|backup-dir)=/.test(a)&&a!=='--apply')||args.filter(a=>a==='--apply').length>1)throw new Error('Unknown or duplicate flag');
 const get=k=>{const values=args.filter(a=>a.startsWith('--'+k+'='));if(values.length>1)throw new Error('Duplicate flag --'+k);return values[0]?.slice(k.length+3);};
 const database=get('database'),apply=args.includes('--apply'),expectDigest=get('expect-digest'),backupDir=get('backup-dir');
 if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit --database and temporary MONGODB_URI required');
 if(apply&&(!/^[a-f0-9]{64}$/.test(expectDigest??'')||!backupDir))throw new Error('--apply requires reviewed digest and new private backup directory');
 const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
 try{
  await client.connect();const db=client.db(database),session=client.startSession();
  try{console.log(JSON.stringify(await runNmcPgReferences({db,session,database,apply,expectDigest,backupDir}),null,2));}finally{await session.endSession();}
 }finally{await client.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))main().catch(err=>{console.error(err.message);process.exitCode=1;});
