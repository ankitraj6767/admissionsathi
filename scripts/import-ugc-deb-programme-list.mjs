import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { resolve, relative, isAbsolute, join, sep } from 'node:path';
import { MongoClient, BSON } from 'mongodb';
import programmeLibrary from '../src/lib/official-ugc-deb-programmes.ts';
const { validateUgcDebManifest }=programmeLibrary;

export const COLLECTION = 'officialprogrammeofferings';
const read = path => JSON.parse(readFileSync(new URL('../'+path, import.meta.url),'utf8'));
const root = realpathSync(fileURLToPath(new URL('../',import.meta.url)));
const hash = value => createHash('sha256').update(value).digest('hex');
const norm = value => String(value ?? '').trim().replace(/\s+/g,' ').toLowerCase();
const ejson = value => BSON.EJSON.stringify(value,{relaxed:false});
const sameId = (a,b) => a != null && b != null && String(a)===String(b);
const manifestPath='data/verified/ugc-deb-july-2026-programmes.json';
const expectedManifestDigest='6b85e528ff29df400d07cd42ca04d6d1a8ee6820a45a1a734cd550514d355be2';
const crosswalkPath='data/verified/ugc-deb-july-2026-crosswalk.json';
const crosswalkDigest='1cbf4fb98567d281ebce05afcb162baea901c73b48b4aabd217a6db252c05acb';
const canonicalPaths=[
 'data/verified/nirf-2025-cohort.json',
 ...[2,3,4,5].map(n=>'data/verified/nirf-2025-cohort-'+n+'.json'),
 ...[1,2,3,4,5].map(n=>'data/verified/official-institution-identities-'+n+'.json'),
 'data/verified/official-nongovernment-institution-identities-1.json',
];
const exactKey=(name,state)=>JSON.stringify([norm(name),norm(state)]);

export const sourceManifest=validateUgcDebManifest(read(manifestPath));
const canonical=canonicalPaths.flatMap(path=>read(path).institutions.map(record=>({path,record})));
const reviewedCrosswalk=read(crosswalkPath);

export function validateCrosswalk(input) {
 if(hash(JSON.stringify(input))!==crosswalkDigest||input.sourceProgrammesDigest!==expectedManifestDigest)
   throw new Error('UGC-DEB crosswalk differs from exact reviewed snapshot');
 const counts=new Map();
 const canonicalByKey=new Map();
 for(const c of canonical){
  const key=exactKey(c.record.name,c.record.state);
  canonicalByKey.set(key,[...(canonicalByKey.get(key)??[]),c]);
 }
 for(const r of sourceManifest.records){
  const key=exactKey(r.institution,r.state);
  counts.set(key,(counts.get(key)??0)+1);
 }
 const matches=new Map();
 for(const c of input.institutions){
  const key=exactKey(c.sourceInstitution,c.sourceState), exact=canonicalByKey.get(key);
  if(matches.has(key)||exact?.length!==1||counts.get(key)!==c.sourceReferenceCount)
    throw new Error('Crosswalk institution identity/count ambiguous');
  const {path,record}=exact[0];
  if(path!==c.canonicalIdentityManifest || c.sourceId!==record.sourceId ||
    c.canonicalName!==record.name || c.canonicalCity!==record.city ||
    c.canonicalState!==record.state || c.canonicalWebsite!==record.website ||
    c.canonicalSourceUrl!==(record.rankingSource??record.governmentSource))
      throw new Error('Crosswalk canonical fingerprint mismatch');
  matches.set(key,{...c,record});
 }
 if(matches.size!==31||[...matches.values()].reduce((a,c)=>a+c.sourceReferenceCount,0)!==372)
   throw new Error('Crosswalk reviewed coverage changed');
 const degree=input.genericDegreeReferenceMappings[0];
 if(input.genericDegreeReferenceMappings.length!==1)throw new Error('Unexpected degree mapping');
 const rows=read(degree.canonicalEvidenceMapping).programmeMappings.filter(r=>
  r.sourceId===degree.canonicalEvidenceRelationSourceId && r.canonicalCourseSlug===degree.canonicalCourseSlug &&
  r.canonicalCourseName===degree.canonicalCourseName && r.exactProgrammeName===degree.canonicalEvidenceProgrammeName &&
  r.programmeSourceUrl===degree.canonicalEvidenceProgrammeSourceUrl && r.level===degree.canonicalLevel &&
  r.categorySlug===degree.canonicalCategorySlug);
 const institution=canonical.filter(c=>c.record.sourceId===degree.canonicalEvidenceRelationSourceId);
 if(rows.length!==1||institution.length!==1)throw new Error('MBA generic degree source evidence changed');
 return {matches,degree:{...degree,reviewedDurationMonths:rows[0].durationMonths,proofInstitution:institution[0].record}};
}
const crosswalk=validateCrosswalk(reviewedCrosswalk);

function evidenceMarker(row){
 return row.rankingSource
    ? '('+row.sourceId+'): '+row.rankingSource+'.'
    : 'Official institution identity ('+row.sourceId+'): '+row.governmentSource+'. Campus: '+row.locationSource+'.';
}
function matchingCollege(colleges,row){
 const idMarker='('+row.sourceId+')';
 // Consider nonpublished and wrong-fingerprint candidates too. Never silently
 // choose the first exact candidate from duplicated identity records.
 const options=colleges.filter(c=>exactKey(c.name,c.stateName)===exactKey(row.name,row.state)||
   (typeof c.dataSourceNote==='string'&&c.dataSourceNote.includes(idMarker)));
 if(options.length!==1)return null;
 const c=options[0];
 return c.status==='published'&&c.isDeleted===false&&c.name===row.name&&c.cityName===row.city&&
  c.stateName===row.state&&c.contact?.website===row.website&&typeof c.dataSourceNote==='string'&&
  c.dataSourceNote.includes(evidenceMarker(row))?c:null;
}
function degreeReference(docs){
 const m=crosswalk.degree;
 const options=docs.courses.filter(c=>c.slug===m.canonicalCourseSlug||norm(c.name)===norm(m.canonicalCourseName));
 const categories=docs.coursecategories.filter(c=>c.slug===m.canonicalCategorySlug);
 if(options.length!==1||categories.length!==1)return null;
 const course=options[0],category=categories[0];
 if(category.status!=='active'||course.name!==m.canonicalCourseName||course.slug!==m.canonicalCourseSlug||
   course.level!==m.canonicalLevel||course.status!=='published'||course.isDeleted!==false||
   !sameId(course.category,category._id)||course.categoryName!==category.name||
   course.durationMonths!==m.reviewedDurationMonths)return null;
 const proof=matchingCollege(docs.colleges,m.proofInstitution);
 if(!proof)return null;
 const relations=docs.collegecourses.filter(r=>
  sameId(r.college,proof._id)&&sameId(r.course,course._id)&&r.courseName===m.canonicalEvidenceProgrammeName&&
  r.status==='active'&&r.provenance?.sourceId===m.canonicalEvidenceRelationSourceId&&
  r.provenance?.programmeSourceUrl===m.canonicalEvidenceProgrammeSourceUrl&&r.level===m.canonicalLevel);
 return relations.length===1?course:null;
}

function sourceKey(row) {
 return hash(JSON.stringify([sourceManifest.year,sourceManifest.session,...[
   row.institution,row.institutionType,row.state,row.programme,row.mode,row.level??'',
 ].map(norm)]));
}
function normalizedRecord(r){
 // Shape for immutable comparison only. Any unexpected existing field or
 // changed link is a conflict; ordinary timestamps are intentionally absent.
 return Object.fromEntries(Object.keys(r).sort().map(k=>[k,r[k]]));
}

/**
 * Prepare isolated source registry documents, never CollegeCourse, Course or
 * College mutations. This preserves mode/year separately and omits every
 * unavailable detail, rather than synthesizing a zero, fee or duration.
 */
export function planSourceRegistry(docs) {
 const linkedCollegeByKey=new Map();
 for(const [key,c] of crosswalk.matches)linkedCollegeByKey.set(key,matchingCollege(docs.colleges,c.record));
 const genericCourse=degreeReference(docs);
 const prepared=sourceManifest.records.map(row=>{
  const key=exactKey(row.institution,row.state), candidate=crosswalk.matches.get(key), college=linkedCollegeByKey.get(key);
  const degree=norm(row.programme)===norm(crosswalk.degree.sourceTitle)&&row.level===crosswalk.degree.sourceLevel;
  return {
   _id:'ugc-deb-july-2026:'+sourceKey(row),
   kind:'official-programme-listing-reference',
   sourceUrl:sourceManifest.sourceUrl,sourceRetrievedOn:sourceManifest.retrievedOn,sourceManifestSha256:expectedManifestDigest,
   academicYear:sourceManifest.year,session:sourceManifest.session,sourceRows:row.sourceRows,
   institutionName:row.institution,institutionType:row.institutionType,state:row.state,
   programmeName:row.programme,studyModeSource:row.mode,levelSource:row.level,
   ...(candidate?{reviewedCanonicalInstitutionSourceId:candidate.sourceId,reviewedCanonicalInstitutionEvidenceUrl:candidate.canonicalSourceUrl}:{}),
   ...(college?{institutionReferenceCollegeId:college._id}:{}),
   ...(degree?{reviewedGenericDegreeCandidateSlug:crosswalk.degree.canonicalCourseSlug}:{}),
   ...(degree&&genericCourse?{genericDegreeReferenceCourseId:genericCourse._id}:{}),
  };
 });
 const existing=new Map();
 for(const row of docs.registry){
  if(existing.has(String(row._id)))throw new Error('Duplicate registry ID');
  existing.set(String(row._id),row);
 }
 const insert=[], conflicts=[], unchanged=[];
 for(const row of prepared){
  const stored=existing.get(row._id);
  if(!stored) insert.push(row);
  else if(ejson(normalizedRecord(stored))===ejson(normalizedRecord(row)))unchanged.push(row._id);
  else conflicts.push({id:row._id,reason:'Existing record differs; preserve and review, never overwrite'});
 }
 return {
  insert, conflicts, unchanged, summary:{
    sourceListings:prepared.length,
    reviewedInstitutionCandidateRows:prepared.filter(r=>r.reviewedCanonicalInstitutionSourceId).length,
    matchedPublishedInstitutionRows:prepared.filter(r=>r.institutionReferenceCollegeId).length,
    reviewedGenericDegreeCandidateRows:prepared.filter(r=>r.reviewedGenericDegreeCandidateSlug).length,
    matchedPublishedGenericDegreeRows:prepared.filter(r=>r.genericDegreeReferenceCourseId).length,
    bothCanonicalReferencesRows:prepared.filter(r=>r.institutionReferenceCollegeId&&r.genericDegreeReferenceCourseId).length,
    insert:insert.length,unchanged:unchanged.length,conflicts:conflicts.length,
  }
 };
}
const projection={
 registry:undefined,
 colleges:{_id:1,name:1,cityName:1,stateName:1,status:1,isDeleted:1,'contact.website':1,dataSourceNote:1},
 courses:{_id:1,name:1,slug:1,category:1,categoryName:1,level:1,status:1,isDeleted:1,durationMonths:1},
 coursecategories:{_id:1,slug:1,name:1,status:1},
 collegecourses:{_id:1,college:1,course:1,courseName:1,level:1,status:1,'provenance.sourceId':1,'provenance.programmeSourceUrl':1},
};
async function readSnapshot(db,session){
 const docs={};
 for(const [key,p] of Object.entries(projection)){
  const collection=db.collection(key==='registry'?COLLECTION:key);
  docs[key]=await collection.find({}, {session,...(p?{projection:p}:{})}).sort({_id:1}).toArray();
 }
 return docs;
}
export function digestSourceRegistry(docs,plan,database){
 return hash(ejson({database,collection:COLLECTION,source:expectedManifestDigest,crosswalk:crosswalkDigest,docs,plan}));
}
function outside(parent,child){const r=relative(parent,child);return r!==''&&(r==='..'||r.startsWith('..'+sep)||isAbsolute(r));}
function backupRegistry(folder,database,docs,plan,digest){
 const dir=resolve(folder);
 // Require new folder, direct real parent, and no backing up inside repo.
 const parent=realpathSync(resolve(dir,'..'));
 if(!outside(root,join(parent,dir.split(sep).at(-1))))throw new Error('Backup must be outside repository');
 mkdirSync(dir,{mode:0o700});
 const files={
   'registry-before.ejson':ejson(docs.registry),
   'planned-insert-identities.json':JSON.stringify(plan.insert.map(r=>r._id)),
 };
 const manifest={database,collection:COLLECTION,digest,sourceManifestSha256:expectedManifestDigest,
   crosswalkSha256:crosswalkDigest,files:Object.fromEntries(Object.entries(files).map(([k,v])=>[k,hash(v)]))};
 for(const [name,body] of Object.entries({...files,'manifest.json':JSON.stringify(manifest,null,2)})){
    const file=join(dir,name);writeFileSync(file,body,{flag:'wx',mode:0o600});
    if(readFileSync(file,'utf8')!==body)throw new Error('Backup verification failed '+name);
 }
 return manifest;
}
export async function runSourceRegistry({db,session,database,apply=false,expectDigest,backupDir}){
 if(apply&&(!/^[a-f0-9]{64}$/.test(expectDigest??'')||!backupDir))throw new Error('--apply requires reviewed --expect-digest and new --backup-dir');
 try{
  session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
  const docs=await readSnapshot(db,session), plan=planSourceRegistry(docs), digest=digestSourceRegistry(docs,plan,database);
  const summary={database,collection:COLLECTION,mode:apply?'apply':'dry-run',digest,...plan.summary,conflictDetails:plan.conflicts};
  if(!apply){await session.abortTransaction();return summary;}
  if(digest!==expectDigest)throw new Error('Reviewed registry plan changed; dry-run again');
  if(plan.conflicts.length)throw new Error('Existing source registry records differ; no writes');
  if(!plan.insert.length){await session.abortTransaction();return {...summary,verifiedInserted:false};}
  const backup=backupRegistry(backupDir,database,docs,plan,digest);
  const result=await db.collection(COLLECTION).insertMany(plan.insert,{ordered:true,session});
  if(result.insertedCount!==plan.insert.length)throw new Error('Unexpected registry insert count');
  await session.commitTransaction();
  // Never retry an ambiguous commit automatically.
  const inserted=await db.collection(COLLECTION).find({_id:{$in:plan.insert.map(r=>r._id)}}).toArray();
  const post=new Map(inserted.map(x=>[x._id,x]));
  if(inserted.length!==plan.insert.length||plan.insert.some(x=>!post.has(x._id)||ejson(normalizedRecord(post.get(x._id)))!==ejson(normalizedRecord(x))))
    throw new Error('Post-commit registry fingerprints differ; operator verification required');
  return {...summary,verifiedInserted:true,backup};
 }catch(err){if(session.inTransaction())await session.abortTransaction();throw err;}
}
async function main(){
 const args=process.argv.slice(2);
 if(args.some(a=>!/^--(?:database|expect-digest|backup-dir)=/.test(a)&&a!=='--apply'))throw new Error('Unknown flag');
 const get=k=>{const values=args.filter(a=>a.startsWith('--'+k+'='));if(values.length>1)throw new Error('Duplicate flag --'+k);return values[0]?.slice(k.length+3);};
 const database=get('database'),apply=args.includes('--apply'),expectDigest=get('expect-digest'),backupDir=get('backup-dir');
 if(!database||!(/^[A-Za-z0-9_-]+$/.test(database))||!process.env.MONGODB_URI)throw new Error('Explicit --database and temporary MONGODB_URI required');
 if(apply&&(!/^[a-f0-9]{64}$/.test(expectDigest??'')||!backupDir))throw new Error('--apply requires reviewed --expect-digest and new --backup-dir');
 const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
 try{
  await client.connect();const db=client.db(database),session=client.startSession();
  try{console.log(JSON.stringify(await runSourceRegistry({db,session,database,apply,expectDigest,backupDir}),null,2));}
  finally{await session.endSession();}
 }finally{await client.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))main().catch(err=>{console.error(err.message);process.exitCode=1;});
