import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, sep, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual as eq } from 'node:util';
import { MongoClient, BSON } from 'mongodb';
import * as evidenceModule from '../src/lib/programme-fee-evidence.ts';
const { programmeFeeDatasetSchema, storedFeeScheduleListSchema, OFFICIAL_FEE_DOMAINS, isOfficialFeeEvidenceUrl } = evidenceModule.default ?? evidenceModule;

const hash=x=>createHash('sha256').update(x).digest('hex');
const ejson=x=>BSON.EJSON.stringify(x,{relaxed:false});
const oid=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const norm=x=>String(x??'').normalize('NFKD').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]/g,'');
const rankingCategory={E:'Engineering',D:'Medical',M:'Management',L:'Law',P:'Pharmacy',A:'Architecture',G:'Agriculture',N:'Dental',C:'College'};
const allowed=isOfficialFeeEvidenceUrl;
const sameWebsite=(a,b)=>{try{const x=new URL(a),y=new URL(b);return x.protocol==='https:'&&y.protocol==='https:'&&!x.username&&!x.password&&!x.port&&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')&&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'');}catch{return false;}};
const hasNirf=(note,sourceId)=>{
  if(!OFFICIAL_FEE_DOMAINS[sourceId]||typeof note!=='string')return false;
  const official='https://www.nirfindia.org/Rankings/2025/'+rankingCategory[sourceId.split('-')[1]]+'Ranking.html';
  return [': ', ', '].some(delimiter=>{
    const marker='('+sourceId+')'+delimiter+official, i=note.indexOf(marker);
    return i>=0&&/^(?:$|\s|[.;](?:\s|$))/.test(note.slice(i+marker.length));
  });
};

// Exact mappings mirror the reviewed programme importer. No inference from a title similarity.
const mappings=[
  [['B.Tech. in Computer Science and Engineering','B.Tech. in Computer Science & Engineering'],'b-tech-cse','B.Tech Computer Science & Engineering'],
  [['B.Tech. in Aerospace Engineering'],'b-tech-aerospace','B.Tech. in Aerospace Engineering'],
  [['B.Tech. in Mechanical Engineering'],'b-tech-mechanical','B.Tech. in Mechanical Engineering'],
  [['B.Tech. in Electrical Engineering'],'b-tech-electrical','B.Tech. in Electrical Engineering'],
  [['Post Graduate Programme in Management (PGP) – MBA','Master of Business Administration (MBA)'],'mba','Master of Business Administration (MBA)'],
  [['One Year MBA (MBA-PGPX)'],'mba-pgpx','One Year MBA (MBA-PGPX)'],
  [['Post Graduate Programme in Business Analytics (PGPBA) – MBA (Business Analytics)'],'mba-business-analytics','MBA (Business Analytics)'],
  [['Post Graduate Programme in Management (PGP)'],'pgp-management','Post Graduate Programme in Management (PGP)'],
  [['Post Graduate Programme in Finance (PGP-Finance)'],'pgp-finance','Post Graduate Programme in Finance (PGP-Finance)'],
  [['Master of Business Administration - Agribusiness Management (MBA-ABM)'],'mba-abm','Master of Business Administration - Agribusiness Management (MBA-ABM)'],
  [['Bachelor of Medicine and Bachelor of Surgery (M.B.B.S.)','Bachelor of Medicine and Bachelor of Surgery (MBBS)'],'mbbs','MBBS'],
  [['B.Sc. (Hons.) Nursing'],'b-sc-hons-nursing','B.Sc. (Hons.) Nursing'],
  [['BSc Degree in Nursing'],'b-sc-nursing','B.Sc Nursing'],
  [['Bachelor of Occupational Therapy (BOT)'],'bot','Bachelor of Occupational Therapy (BOT)'],
  [['Bachelor of Physiotherapy (BPT)'],'bpt','Bachelor of Physiotherapy (BPT)'],
  [['B.A., LL.B. (Hons.)','B.A.LL.B.(Hons.)'],'ba-llb','BA LLB (Hons)','Integrated'],
  [['LL.M. (Master of Laws)','LL.M. (One Year)'],'llm','LLM'],
];
const feeCohort2Mappings=JSON.parse(readFileSync(new URL('../data/verified/programme-fee-evidence-2-mapping.json',import.meta.url),'utf8')).programmeMappings;
const newFeeIds=new Set(feeCohort2Mappings.map(m=>m.sourceId));
function mapping(row,p){
  if(!newFeeIds.has(row.sourceId))return mappings.find(m=>m[0].includes(row.programmeName));
  const m=feeCohort2Mappings.find(x=>x.sourceId===row.sourceId&&x.exactInstitutionName===row.institutionName&&
    x.exactProgrammeName===row.programmeName&&x.programmeSourceUrl===row.programmeSourceUrl&&
    x.feeSourceUrl===row.sourceUrl&&x.feeAcademicCycle===row.academicCycle&&
    (!p||(x.durationMonths===p.durationMonths&&x.normalizedStudyMode===(p.studyMode?'Full Time':undefined))));
  return m?[[m.exactProgrammeName],m.canonicalCourseSlug,m.canonicalCourseName,m.level,true]:undefined;
}
function matchWebsite(c,i){
  if(sameWebsite(c,i.officialWebsite))return true;
  // Exact NIPER Mohali official directory alias already reviewed by programme importer; no rewrite.
  return i.sourceId==='IR-P-U-0380'&&sameWebsite(i.officialWebsite,'https://www.niper.ac.in/')&&sameWebsite(c,'https://niper.gov.in/');
}
const scheduleIdentity=row=>[row.sourceId,row.programmeName,row.academicCycle,row.campus??''];
const evidenceId=row=>hash(JSON.stringify(scheduleIdentity(row)));
// Canonical content hash independent of object key insertion order, preserving array order.
function canonical(x){
  if(Array.isArray(x))return x.map(canonical);
  if(x&&typeof x==='object')return Object.fromEntries(Object.keys(x).sort().map(k=>[k,canonical(x[k])]));
  return x;
}
const evidenceHash=row=>hash(JSON.stringify(canonical(row)));
function forStorage(row){return {...row,evidenceId:evidenceId(row),evidenceHash:evidenceHash(row)};}

export function validateFeeData(input,cohort){
  const data=programmeFeeDatasetSchema.parse(input), ids=new Set();
  if(data.retrievedOn>new Date().toISOString().slice(0,10))throw new Error('Future evidence date');
  for(const row of data.rows){
    const key=evidenceId(row);
    if(ids.has(key))throw new Error('Duplicate programme/cycle/campus fee schedule');ids.add(key);
    if(row.retrievedOn!==data.retrievedOn)throw new Error('Evidence date disagrees with dataset');
    if(!allowed(row.sourceUrl,row.sourceId)||!allowed(row.programmeSourceUrl,row.sourceId))throw new Error('Fee evidence must be an official institutional HTTPS source');
    const i=cohort.institutions.filter(x=>x.sourceId===row.sourceId&&x.name===row.institutionName&&x.city===row.city&&x.state===row.state);
    if(i.length!==1||!allowed(i[0].officialWebsite,row.sourceId))throw new Error('Exact institution not found in original verified programme cohort');
    const p=i[0].programmes.filter(x=>x.programmeName===row.programmeName&&x.programmeSourceUrl===row.programmeSourceUrl);
    if(p.length!==1||!mapping(row,p[0]))throw new Error('Exact mapped programme evidence not in original cohort');
    const facts=new Set();
    for(const f of row.fees){
      const factKey=JSON.stringify([f.feeType,f.currency,f.basis,f.applicableCategory,f.appliesToYears??[],f.appliesToCourseYears??[]]);
      if(facts.has(factKey))throw new Error('Duplicate or conflicting fee component for '+row.programmeName);
      facts.add(factKey);
      if(f.amount===0&&f.feeType==='Tuition'&&!f.waiver)throw new Error('Zero tuition needs an explicit published remission');
      if(f.basis==='academic_year_total_as_published'&&!f.provisional)throw new Error('This staged aggregate is provisional, not a recurring annual fee');
    }
  }
  return data;
}

export function makeFeePlan(input,cohort,docs){
  const data=validateFeeData(input,cohort), plans=new Map(), skipped=[];
  for(const row of data.rows){
    const block=reason=>skipped.push({sourceId:row.sourceId,programmeName:row.programmeName,academicCycle:row.academicCycle,reason});
    const identity=cohort.institutions.find(i=>i.sourceId===row.sourceId);
    const p=identity.programmes.find(p=>p.programmeName===row.programmeName);
    const m=mapping(row,p), expectedLevel=m[3]??p.level;
    const colleges=docs.colleges.filter(c=>c.status==='published'&&c.isDeleted===false&&c.name===identity.name&&c.cityName===identity.city&&c.stateName===identity.state&&matchWebsite(c.contact?.website,identity)&&hasNirf(c.dataSourceNote,identity.sourceId));
    if(colleges.length!==1){block('Exact published NIRF institution not unique or unavailable');continue;}
    const c=colleges[0];
    const relations=docs.collegecourses.filter(x=>oid(x.college,c._id)&&x.courseName===row.programmeName);
    if(relations.length!==1){block('Exact CollegeCourse title/college relation not unique or unavailable');continue;}
    const rel=relations[0];
    if(rel.status!=='active'||rel.specialization!=null||rel.collegeName!==c.name||rel.collegeSlug!==c.slug||rel.level!==expectedLevel||rel.durationMonths!==p.durationMonths||
      rel.provenance?.sourceId!==row.sourceId||rel.provenance?.programmeSourceUrl!==row.programmeSourceUrl||rel.provenance?.admissionsUrl!==p.admissionsUrl||
      (p.studyMode&&rel.studyMode!=='Full Time')||!Array.isArray(c.courses)||!c.courses.some(x=>oid(x,rel.course))){
      block('Active relation, exact programme provenance, level/duration/mode or College.courses association changed');continue;
    }
    const matches=docs.courses.filter(x=>oid(x._id,rel.course));
    if(matches.length!==1||matches[0].status!=='published'||matches[0].isDeleted!==false||matches[0].slug!==m[1]||(m[4]?matches[0].name!==m[2]:norm(matches[0].name)!==norm(m[2]))||
      matches[0].level!==expectedLevel||matches[0].durationMonths!==p.durationMonths||(rel.studyMode&&!matches[0].studyModes?.includes(rel.studyMode))){
      block('Published canonical Course reference/mapping conflict');continue;
    }
    const existing=rel.feeEvidence===undefined?[]:rel.feeEvidence;
    const valid=storedFeeScheduleListSchema.safeParse(existing);
    if(!valid.success){block('Existing evidence has unrecognized or edited schema; preserved for manual review');continue;}
    const storage=forStorage(row), plan=plans.get(String(rel._id));
    const combined=plan?.after??existing;
    // Same programme/cycle/campus is never replaced, even with a different source URL.
    const same=combined.filter(x=>x.evidenceId===storage.evidenceId||eq(scheduleIdentity(x),scheduleIdentity(storage)));
    if(same.length){
      const sameContent=same.length===1&&eq(canonical(same[0]),canonical(storage));
      block(sameContent?'Already imported exact evidence':'Existing same-cycle evidence differs; preserved for admin review');continue;
    }
    const after=[...combined,storage];
    const validated=storedFeeScheduleListSchema.safeParse(after);
    if(!validated.success){block('Maximum or validation conflict in fee evidence array');continue;}
    plans.set(String(rel._id),{id:rel._id,college:rel.college,course:rel.course,programmeName:rel.courseName,sourceId:row.sourceId,programmeSourceUrl:row.programmeSourceUrl,before:rel.feeEvidence,after,added:[...(plan?.added??[]),storage]});
  }
  return {updates:[...plans.values()],skipped,sourceBlockers:data.blockers};
}
export function digestFeePlan(data,cohort,docs,plan,database){
  const pick=(x,keys)=>Object.fromEntries(keys.filter(k=>x[k]!==undefined).map(k=>[k,x[k]]));
  const snapshot={
    colleges:docs.colleges.map(x=>({...pick(x,['_id','name','slug','cityName','stateName','status','isDeleted','dataSourceNote','courses']),website:x.contact?.website??null})),
    courses:docs.courses.map(x=>pick(x,['_id','name','slug','status','isDeleted','level','durationMonths','studyModes'])),
    collegecourses:docs.collegecourses.map(x=>pick(x,['_id','college','collegeName','collegeSlug','course','courseName','specialization','status','level','durationMonths','studyMode','provenance','feeEvidence','annualFee','totalFee','hostelFee'])),
  };
  return hash(ejson({data,cohort,snapshot,plan,database,version:2,feeCohort2Mappings}));
}
function outside(v){return v!==''&&(isAbsolute(v)||v==='..'||v.startsWith('..'+sep));}
export function backupFeeSnapshot(folder,database,docs,digest){
  const root=realpathSync(process.cwd());
  if(!outside(relative(root,resolve(folder))))throw new Error('Backup must be outside checkout');
  mkdirSync(folder,{recursive:true});
  const actual=realpathSync(folder);
  if(!outside(relative(root,actual)))throw new Error('Backup must be outside checkout');
  const collections=[];
  for(const [collection,rows] of Object.entries(docs)){
    const body=ejson(rows),path=join(actual,collection+'.ejson');
    writeFileSync(path,body,{flag:'wx',mode:0o600});
    const actualBody=readFileSync(path,'utf8');
    if(actualBody!==body||BSON.EJSON.parse(actualBody,{relaxed:false}).length!==rows.length)throw new Error('Backup verification failed: '+collection);
    collections.push({collection,count:rows.length,sha256:hash(actualBody)});
  }
  const body=JSON.stringify({database,digest,createdAt:new Date().toISOString(),collections},null,2), path=join(actual,'manifest.json');
  writeFileSync(path,body,{flag:'wx',mode:0o600});
  if(readFileSync(path,'utf8')!==body)throw new Error('Backup manifest verification failed');
  return collections;
}
async function readSnapshot(db,session,data){
  const names=[...new Set(data.rows.map(r=>r.institutionName))];
  const colleges=await db.collection('colleges').find({name:{$in:names}},{session}).sort({_id:1}).toArray();
  const collegecourses=await db.collection('collegecourses').find({college:{$in:colleges.map(c=>c._id)}},{session}).sort({_id:1}).toArray();
  const courses=await db.collection('courses').find({_id:{$in:collegecourses.map(c=>c.course)}},{session}).sort({_id:1}).toArray();
  return {colleges,courses,collegecourses};
}
function assertSnapshot(docs){
  if(!docs||!['colleges','courses','collegecourses'].every(c=>Array.isArray(docs[c])))throw new Error('Snapshot must contain colleges, courses and collegecourses arrays');
  return {colleges:docs.colleges,courses:docs.courses,collegecourses:docs.collegecourses};
}
const readJson=file=>JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,''));
function summary(data,plan,digest,database,mode){
  return {mode,database,digest,schedulesInDataset:data.rows.length,relationsToUpdate:plan.updates.length,schedulesToAppend:plan.updates.reduce((n,p)=>n+p.added.length,0),
    added:plan.updates.map(x=>({programme:x.programmeName,sourceId:x.sourceId,schedules:x.added})),skipped:plan.skipped,sourceBlockers:plan.sourceBlockers,
    scalarFeePolicy:'No annualFee, totalFee or hostelFee promotion; preserve all existing metric values.'};
}
async function main(){
  const args=process.argv.slice(2), get=k=>args.find(x=>x.startsWith('--'+k+'='))?.slice(k.length+3);
  if(args.some(a=>!/^--(?:file|programmes|snapshot|database|expect-digest|backup-dir)=/.test(a)&&a!=='--apply'&&a!=='--validate-only'))throw new Error('Unknown flag');
  const apply=args.includes('--apply'), database=get('database'),expected=get('expect-digest'), folder=get('backup-dir'), snapshot=get('snapshot');
  const dataFile=get('file')??'data/verified/programme-fee-evidence-1.json', programmeFile=get('programmes')??'data/verified/programmes-1.json';
  const programmeFiles=programmeFile.split(',');
  const cohort=programmeFiles.length===1?readJson(programmeFiles[0]):{institutions:programmeFiles.flatMap(file=>readJson(file).institutions)};
  const data=validateFeeData(readJson(dataFile),cohort);
  if(apply&&(!database||!expected||!(/^[a-f0-9]{64}$/.test(expected))||!folder||snapshot||args.includes('--validate-only')))throw new Error('Apply requires --database, --expect-digest and private --backup-dir; no offline snapshot apply');
  if(args.includes('--validate-only')||(!database&&!snapshot)){
    console.log(JSON.stringify({mode:'validate-only',schedules:data.rows.length,feeFacts:data.rows.reduce((n,r)=>n+r.fees.length,0),sourceBlockers:data.blockers},null,2));return;
  }
  if(snapshot){
    const docs=assertSnapshot(BSON.EJSON.parse(readFileSync(snapshot,'utf8'))),plan=makeFeePlan(data,cohort,docs);
    console.log(JSON.stringify(summary(data,plan,digestFeePlan(data,cohort,docs,plan,database??'offline'),'offline','offline-dry-run'),null,2));return;
  }
  if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit database and temporary MONGODB_URI required for live dry-run/apply');
  const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
  try{
    await client.connect();const db=client.db(database),session=client.startSession();
    try{
      session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
      const docs=await readSnapshot(db,session,data),plan=makeFeePlan(data,cohort,docs),digest=digestFeePlan(data,cohort,docs,plan,database);
      const report=summary(data,plan,digest,database,apply?'apply':'dry-run');
      if(!apply){await session.abortTransaction();console.log(JSON.stringify(report,null,2));return;}
      if(digest!==expected)throw new Error('Source/catalog/plan changed; rerun live preview and review new digest');
      if(!plan.updates.length)throw new Error('No eligible new fee schedules; nothing written');
      const backup=backupFeeSnapshot(resolve(folder),database,docs,digest),now=new Date();
      for(const p of plan.updates){
        const filter={_id:p.id,college:p.college,course:p.course,courseName:p.programmeName,status:'active','provenance.sourceId':p.sourceId,'provenance.programmeSourceUrl':p.programmeSourceUrl,
          feeEvidence:p.before===undefined?{$exists:false}:p.before};
        const r=await db.collection('collegecourses').updateOne(filter,{$set:{feeEvidence:p.after,updatedAt:now}},{session});
        if(r.matchedCount!==1||r.modifiedCount!==1)throw new Error('Relation/evidence changed during import: '+p.programmeName);
      }
      await session.commitTransaction();
      for(const p of plan.updates){
        const stored=await db.collection('collegecourses').findOne({_id:p.id},{projection:{feeEvidence:1}});
        if(!stored||!eq(canonical(stored.feeEvidence),canonical(p.after)))throw new Error('Post-commit evidence verification failed: '+p.programmeName);
      }
      console.log(JSON.stringify({...report,verified:true,backup},null,2));
    }catch(err){if(session.inTransaction())await session.abortTransaction();throw err;}finally{await session.endSession();}
  }finally{await client.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))main().catch(e=>{console.error(e.message);process.exitCode=1;});
