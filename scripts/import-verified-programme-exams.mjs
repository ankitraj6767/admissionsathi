import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as equal } from 'node:util';
import { MongoClient, BSON, ObjectId } from 'mongodb';
import { z } from 'zod';
const readJson=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
const reviewedFile=new URL('../data/verified/programme-exam-associations-1.json',import.meta.url);
const approved=readJson(reviewedFile);
const sourceProgrammes=[1,2,3].flatMap(n=>readJson(new URL('../data/verified/programmes-'+n+'.json',import.meta.url)).institutions);
const officialExamSources=readJson(new URL('../data/verified/exams-2027-official.json',import.meta.url));
const sha=x=>createHash('sha256').update(x).digest('hex');
const encode=x=>BSON.EJSON.stringify(x,{relaxed:false});
const oid=x=>x instanceof ObjectId;
const id=x=>String(x);
const eqid=(a,b)=>oid(a)&&oid(b)&&id(a)===id(b);
const list=x=>x===undefined?[]:Array.isArray(x)&&x.every(oid)&&new Set(x.map(id)).size===x.length?x:null;
const stable=x=>Array.isArray(x)?x.map(stable):x&&typeof x==='object'&&Object.getPrototypeOf(x)===Object.prototype?Object.fromEntries(Object.keys(x).sort().map(k=>[k,stable(x[k])])):x;
const same=(a,b)=>equal(stable(a),stable(b));
const txt=n=>z.string().trim().min(1).max(n);
const url=z.string().url().refine(s=>{const u=new URL(s);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;},'Official HTTPS source required');
const scope=z.enum(['current_cycle_with_explicit_programme_route','standing_statutory_route']);
const examSlug=z.enum(['jee-main','jee-advanced','neet-ug','cat','clat','ailet']);
const sourceId=z.string().regex(/^IR-[A-Z]+-[A-Z]+-\d+$/);
const level=z.enum(['Undergraduate','Postgraduate','Integrated']);
const examSchema=z.object({slug:examSlug,name:txt(220),shortName:txt(40),officialWebsite:url,conductingBody:txt(200),catalogExamYear:z.literal(2027),identitySource:url}).strict();
const association=z.object({
 sourceId,institutionName:txt(220),city:txt(120),state:txt(100),officialWebsite:url,rankingSource:url,
 programmeName:txt(180),programmeSourceUrl:url,admissionsUrl:url,level,durationMonths:z.number().int().positive(),programmeReviewedOn:z.string().date(),
 canonicalCourseSlug:txt(120),canonicalCourseName:txt(220),canonicalLevel:level,
 studyMode:z.enum(['Full-time residential','Full-time','Full-time, on campus']).optional(),
 examSlug,examEdition:z.union([z.literal(2026),z.literal(2027),z.null()]),admissionCycle:z.union([z.literal('2027-28'),z.literal('2027-29'),z.null()]),
 paper:txt(200),routeScope:txt(1000),evidenceBasis:scope,programmeRouteSourceUrl:url,issuerRouteSourceUrl:url,reviewedOn:z.string().date(),
}).strict();
const schema=z.object({schemaVersion:z.literal(1),reviewedOn:z.string().date(),purpose:txt(500),notes:z.array(txt(1500)),examIdentities:z.array(examSchema).length(6),associations:z.array(association).min(1),deferred:z.array(z.object({sourceId,programmeName:txt(180),reason:txt(1000)}).strict())}).strict();
function websiteMatch(a,b){
 try{const x=new URL(a),y=new URL(b);return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
 &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;}catch{return false;}
}
function hasRankNote(note,row){
 if(typeof note!=='string'||/demonstration data|demo data|illustrative samples?|synthetic data/i.test(note))return false;
 return [': ', ', '].some(d=>{const marker='('+row.sourceId+')'+d+row.rankingSource,n=note.indexOf(marker);return n>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(note.slice(n+marker.length));});
}
export function validateAssociationData(input){
 const data=schema.parse(input);
 // The reviewed source file itself is the evidence allowlist. --file may not introduce arbitrary new routes.
 if(!same(data,approved))throw new Error('Input differs from exact repository-reviewed associations; review and update manifest first');
 const today=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
 if(data.reviewedOn>today)throw new Error('Review date is in the future');
 const keys=new Set(), examKeys=new Set();
 for(const e of data.examIdentities){
  if(examKeys.has(e.slug))throw new Error('Duplicate exam identity');examKeys.add(e.slug);
  const published=officialExamSources.exams.filter(x=>x.slug===e.slug);
  if(published.length!==1||published[0].officialWebsite!==e.officialWebsite||published[0].conductingBody!==e.conductingBody||published[0].identitySource!==e.identitySource||officialExamSources.cycle!==e.catalogExamYear)throw new Error('Exam identity does not match official issuer catalogue');
 }
 for(const row of data.associations){
  const k=row.sourceId+'|'+row.programmeName;
  if(keys.has(k))throw new Error('Multiple currently reviewed exams for same programme requires manual review');keys.add(k);
  if(!examKeys.has(row.examSlug)||row.reviewedOn!==data.reviewedOn)throw new Error('Unknown exam or review date');
  if(row.evidenceBasis==='standing_statutory_route'?(row.examSlug!=='neet-ug'||row.examEdition!==null||row.admissionCycle!==null):(row.examEdition===null||row.admissionCycle===null))throw new Error('Unverified cycle or standing route');
  if(row.examSlug==='cat'&&(row.examEdition!==2026||row.admissionCycle!=='2027-29'))throw new Error('CAT admission batch and exam edition must remain distinct');
  const institutions=sourceProgrammes.filter(x=>x.sourceId===row.sourceId&&x.name===row.institutionName&&x.city===row.city&&x.state===row.state&&x.officialWebsite===row.officialWebsite);
  if(institutions.length!==1)throw new Error('Exact programme institution missing');
  const p=institutions[0].programmes.filter(x=>x.programmeName===row.programmeName&&x.programmeSourceUrl===row.programmeSourceUrl&&x.admissionsUrl===row.admissionsUrl&&x.level===row.level&&x.durationMonths===row.durationMonths&&x.studyMode===row.studyMode&&x.retrievedOn===row.programmeReviewedOn);
  if(p.length!==1)throw new Error('Exact reviewed programme metadata changed: '+row.programmeName);
 }
 return data;
}
function exactExam(row,e){
 return oid(row._id)&&row.slug===e.slug&&row.name===e.name&&row.shortName===e.shortName&&row.status==='published'&&row.isDeleted===false&&row.examYear===e.catalogExamYear&&
 row.conductingBody===e.conductingBody&&websiteMatch(row.officialWebsite,e.officialWebsite);
}
function exactCollege(c,row){
 return oid(c._id)&&c.status==='published'&&c.isDeleted===false&&c.name===row.institutionName&&c.cityName===row.city&&c.stateName===row.state&&websiteMatch(c.contact?.website,row.officialWebsite)&&hasRankNote(c.dataSourceNote,row);
}
function exactRelation(r,c,row){
 return oid(r._id)&&oid(r.course)&&eqid(r.college,c._id)&&r.courseName===row.programmeName&&r.status==='active'&&r.collegeName===c.name&&r.collegeSlug===c.slug&&r.specialization==null&&r.specializationName==null&&
 r.level===row.canonicalLevel&&r.durationMonths===row.durationMonths&&r.studyMode===(row.studyMode?'Full Time':undefined)&&r.provenance?.sourceId===row.sourceId&&r.provenance?.programmeSourceUrl===row.programmeSourceUrl&&
 r.provenance?.admissionsUrl===row.admissionsUrl&&r.provenance?.retrievedOn===row.programmeReviewedOn&&Array.isArray(c.courses)&&c.courses.some(x=>eqid(x,r.course));
}
function exactCourse(c,r,row){
 return eqid(c._id,r.course)&&c.status==='published'&&c.isDeleted===false&&c.slug===row.canonicalCourseSlug&&c.name===row.canonicalCourseName&&c.level===row.canonicalLevel&&c.durationMonths===row.durationMonths&&(!r.studyMode||c.studyModes?.includes(r.studyMode));
}
const affected=['colleges','collegecourses','courses','exams'];
function snapshotShape(doc){if(!doc||!affected.every(k=>Array.isArray(doc[k])))throw new Error('Missing snapshot collections');return Object.fromEntries(affected.map(k=>[k,doc[k]]));}
export function planExamAssociations(input,snapshot){
 const data=validateAssociationData(input),docs=snapshotShape(snapshot),relations=[],collegePlans=new Map(),skipped=[],already=[];
 for(const row of data.associations){
  const block=reason=>skipped.push({sourceId:row.sourceId,programme:row.programmeName,exam:row.examSlug,reason});
  const identity=data.examIdentities.find(e=>e.slug===row.examSlug),exams=docs.exams.filter(e=>e.slug===row.examSlug);
  if(exams.length!==1||!exactExam(exams[0],identity)){block('Exact published official Exam family missing, ambiguous or edited');continue;}
  const exam=exams[0],colleges=docs.colleges.filter(c=>c.name===row.institutionName&&c.cityName===row.city&&c.stateName===row.state);
  if(colleges.length!==1||!exactCollege(colleges[0],row)){block('Exact published NIRF institution missing, ambiguous or edited');continue;}
  const c=colleges[0],matches=docs.collegecourses.filter(r=>eqid(r.college,c._id)&&r.courseName===row.programmeName);
  if(matches.length!==1||!exactRelation(matches[0],c,row)){block('Exact active programme relation, metadata, provenance or College.courses link mismatch');continue;}
  const r=matches[0],courses=docs.courses.filter(x=>eqid(x._id,r.course));
  if(courses.length!==1||!exactCourse(courses[0],r,row)){block('Exact canonical published Course mismatch');continue;}
  const rex=list(r.examsAccepted),cex=list(c.examsAccepted);
  if(rex===null||cex===null){block('Invalid existing exam-reference array preserved');continue;}
  if(rex.some(x=>!eqid(x,exam._id))){block('Existing different programme exam reference preserved for manual route review');continue;}
  const record={sourceId:row.sourceId,programme:row.programmeName,exam:row.examSlug,edition:row.examEdition,cycle:row.admissionCycle,paper:row.paper,routeSource:row.programmeRouteSourceUrl,issuerSource:row.issuerRouteSourceUrl};
  const programmeAlready=rex.some(x=>eqid(x,exam._id));
  if(!programmeAlready)relations.push({id:r._id,college:r.college,course:r.course,programme:r.courseName,sourceId:row.sourceId,before:r.examsAccepted,after:[...rex,exam._id],examId:exam._id,evidence:record});
  const existing=collegePlans.get(id(c._id)),current=existing?.after??cex;
  if(!current.some(x=>eqid(x,exam._id)))collegePlans.set(id(c._id),{id:c._id,before:c.examsAccepted,after:[...current,exam._id],derived:[...(existing?.derived??[]),record]});
  if(programmeAlready&&current.some(x=>eqid(x,exam._id)))already.push(record);
 }
 return {relations,colleges:[...collegePlans.values()],skipped,already,deferred:data.deferred};
}
const identityFields={
 colleges:['_id','name','slug','cityName','stateName','status','isDeleted','contact','dataSourceNote','courses','examsAccepted'],
 collegecourses:['_id','college','collegeName','collegeSlug','course','courseName','specialization','specializationName','status','level','durationMonths','studyMode','provenance','examsAccepted'],
 courses:['_id','name','slug','status','isDeleted','level','durationMonths','studyModes'],
 exams:['_id','slug','name','shortName','conductingBody','officialWebsite','status','isDeleted','examYear'],
};
export function digestExamAssociationPlan(input,docs,plan,database){
 const picked=Object.fromEntries(affected.map(k=>[k,docs[k].map(x=>Object.fromEntries(identityFields[k].filter(f=>x[f]!==undefined).map(f=>[f,f==='contact'?{website:x.contact?.website??null}:x[f]])))]));
 return sha(encode({version:1,database,data:input,snapshot:picked,plan}));
}
function outside(v){return v!==''&&(isAbsolute(v)||v==='..'||v.startsWith('..'+sep));}
export function backupExamAssociationSnapshot(folder,database,docs,digest){
 const root=realpathSync(process.cwd());if(!outside(relative(root,resolve(folder))))throw new Error('Backup must be private outside checkout');
 mkdirSync(folder,{recursive:true});const actual=realpathSync(folder);if(!outside(relative(root,actual)))throw new Error('Backup must be private outside checkout');
 const collections=[];
 for(const k of affected){
  const body=encode(docs[k]),path=join(actual,k+'.ejson');writeFileSync(path,body,{flag:'wx',mode:0o600});
  const stored=readFileSync(path,'utf8');if(stored!==body||BSON.EJSON.parse(stored).length!==docs[k].length)throw new Error('Backup verification failed '+k);
  collections.push({collection:k,count:docs[k].length,sha256:sha(stored)});
 }
 const body=JSON.stringify({database,digest,createdAt:new Date().toISOString(),collections},null,2),path=join(actual,'manifest.json');
 writeFileSync(path,body,{flag:'wx',mode:0o600});if(readFileSync(path,'utf8')!==body)throw new Error('Backup manifest verification failed');
 return collections;
}
async function readSnapshot(db,session,data){
 const colleges=await db.collection('colleges').find({name:{$in:[...new Set(data.associations.map(r=>r.institutionName))]}},{session}).sort({_id:1}).toArray();
 const collegecourses=await db.collection('collegecourses').find({college:{$in:colleges.map(c=>c._id)}},{session}).sort({_id:1}).toArray();
 const courses=await db.collection('courses').find({_id:{$in:collegecourses.map(c=>c.course)}},{session}).sort({_id:1}).toArray();
 const exams=await db.collection('exams').find({slug:{$in:data.examIdentities.map(e=>e.slug)}},{session}).sort({_id:1}).toArray();
 return {colleges,collegecourses,courses,exams};
}
const summary=(data,plan,digest,database,mode)=>({mode,database,digest,reviewedAssociations:data.associations.length,relationsToUpdate:plan.relations.length,collegesToUpdate:plan.colleges.length,plan,policy:'Append-only verified regular programme routes; no existing exam refs removed, no exam or programme creation, no cycle or eligibility claims.'});
async function main(){
 const args=process.argv.slice(2),get=k=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3);
 if(args.some(a=>!/^--(?:file|snapshot|database|expect-digest|backup-dir)=/.test(a)&&a!=='--apply'&&a!=='--validate-only'))throw new Error('Unknown flag');
 const apply=args.includes('--apply'),database=get('database'),expected=get('expect-digest'),folder=get('backup-dir'),snapshot=get('snapshot');
 const data=validateAssociationData(get('file')?readJson(get('file')):approved);
 if(apply&&(!database||!expected||!(/^[a-f0-9]{64}$/.test(expected))||!folder||snapshot||args.includes('--validate-only')))throw new Error('Apply requires --database, --expect-digest and private --backup-dir; no offline snapshot apply');
 if(args.includes('--validate-only')||(!database&&!snapshot)){console.log(JSON.stringify({mode:'validate-only',associations:data.associations.length,examFamilies:data.examIdentities.length,deferred:data.deferred},null,2));return;}
 if(snapshot){const docs=snapshotShape(BSON.EJSON.parse(readFileSync(snapshot,'utf8'))),plan=planExamAssociations(data,docs);console.log(JSON.stringify(summary(data,plan,digestExamAssociationPlan(data,docs,plan,'offline'),'offline','offline-dry-run'),null,2));return;}
 if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit database and temporary MONGODB_URI required');
 const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});try{
  await client.connect();const db=client.db(database),session=client.startSession();try{
   session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
   const docs=await readSnapshot(db,session,data),plan=planExamAssociations(data,docs),digest=digestExamAssociationPlan(data,docs,plan,database),report=summary(data,plan,digest,database,apply?'apply':'dry-run');
   if(!apply){await session.abortTransaction();console.log(JSON.stringify(report,null,2));return;}
   if(digest!==expected)throw Error('Source/catalog/plan changed; rerun and review digest');
   if(!plan.relations.length&&!plan.colleges.length)throw Error('No eligible new associations');
   const backup=backupExamAssociationSnapshot(resolve(folder),database,docs,digest),now=new Date();
   for(const [collection,updates] of [['collegecourses',plan.relations],['colleges',plan.colleges]]){
    for(const p of updates){
     const filter={_id:p.id,examsAccepted:p.before===undefined?{$exists:false}:p.before,
      ...(collection==='collegecourses'?{college:p.college,course:p.course,courseName:p.programme,status:'active','provenance.sourceId':p.sourceId}:{status:'published',isDeleted:false})};
     const r=await db.collection(collection).updateOne(filter,{$set:{examsAccepted:p.after,updatedAt:now}},{session});
     if(r.matchedCount!==1||r.modifiedCount!==1)throw new Error('Exam reference changed during import '+collection);
    }
   }
   await session.commitTransaction();
   for(const [collection,updates] of [['collegecourses',plan.relations],['colleges',plan.colleges]])for(const p of updates){
    const row=await db.collection(collection).findOne({_id:p.id},{projection:{examsAccepted:1}});if(!row||!same(row.examsAccepted,p.after))throw new Error('Post-commit verification failed '+collection);
   }
   // Re-read linked identities as well as the written refs, not just counts. Snapshot isolation
   // cannot prevent a totally separate later editor change to a read-only exam/course document.
   const afterDocs=await readSnapshot(db,session,data),afterPlan=planExamAssociations(data,afterDocs);
   const confirmed=new Set(afterPlan.already.map(r=>[r.sourceId,r.programme,r.exam].join('|')));
   const appliedEvidence=[...plan.relations.map(r=>r.evidence),...plan.colleges.flatMap(r=>r.derived)];
   if(appliedEvidence.some(r=>!confirmed.has([r.sourceId,r.programme,r.exam].join('|'))))throw new Error('Writes committed, but post-commit linked identity re-verification failed; inspect backup and concurrent edits before retrying');
   console.log(JSON.stringify({...report,verified:true,backup},null,2));
  }catch(e){if(session.inTransaction())await session.abortTransaction();throw e;}finally{await session.endSession();}
 }finally{await client.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))main().catch(e=>{console.error(e.message);process.exitCode=1;});
