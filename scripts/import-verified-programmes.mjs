import { readFileSync, writeFileSync, mkdirSync, realpathSync } from 'node:fs';
import { resolve, relative, isAbsolute, join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { MongoClient, BSON, ObjectId } from 'mongodb';
import { z } from 'zod';
import courseModels from '../src/db/models/course.model.ts';
const { Course } = courseModels;
import collegeModels from '../src/db/models/college.model.ts';
const { CollegeCourse } = collegeModels;

const hash = v => createHash('sha256').update(v).digest('hex');
const encode = v => BSON.EJSON.stringify(v, { relaxed: false });
const id = v => String(v);
const norm = v => String(v ?? '').normalize('NFKD').toLowerCase().replace(/&/g,' and ').replace(/[^a-z0-9]/g,'');
const sameId = (a,b) => a != null && b != null && id(a) === id(b);
const deterministicId = key => new ObjectId(hash('verified-programmes-v1:'+key).slice(0,24));
const officialDomains = {
  'IR-E-U-0456':'iitm.ac.in','IR-E-I-1074':'iitd.ac.in','IR-E-U-0306':'iitb.ac.in','IR-E-I-1075':'iitk.ac.in',
  'IR-M-S-8890':'iima.ac.in','IR-M-S-8903':'iimb.ac.in','IR-M-S-8909':'iimk.ac.in','IR-M-S-8959':'iiml.ac.in',
  'IR-D-N-15':['aiims.edu','aiimsexams.ac.in'],'IR-D-C-45654':['cmch-vellore.edu','cmcvellore.ac.in'],
  'IR-L-U-0238':'nls.ac.in','IR-L-U-0111':['nludelhi.ac.in','nationallawuniversitydelhi.in'],
};
// Cohort 2 reviewed institutional source manifest and explicit per-programme mappings.
// Read only repository-owned evidence; --file cannot replace this allowlist.
const cohort2Mapping=JSON.parse(readFileSync(new URL('../data/verified/programmes-2-mapping.json',import.meta.url),'utf8'));
const cohort2Manifest=JSON.parse(readFileSync(new URL('../data/verified/programmes-2.json',import.meta.url),'utf8'));
const cohort3Mapping=JSON.parse(readFileSync(new URL('../data/verified/programmes-3-mapping.json',import.meta.url),'utf8'));
const cohort3Manifest=JSON.parse(readFileSync(new URL('../data/verified/programmes-3.json',import.meta.url),'utf8'));
Object.assign(officialDomains,cohort2Mapping.officialDomainAllowlist,cohort3Mapping.officialDomainAllowlist);
const governmentDomains=['josaa.nic.in','jeeadv.ac.in','mcc.nic.in','consortiumofnlus.ac.in'];
const httpsUrl=z.string().url().refine(s=>{
  const u=new URL(s); return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;
},'Must be a public HTTPS URL without credentials or an alternate port');
const validHost=(url, domains)=>{const host=new URL(url).hostname;return [domains].flat().some(d=>d&&(host===d||host.endsWith('.'+d)));};
const text=(max)=>z.string().trim().min(1).max(max);
const schema=z.object({
  schemaVersion:z.literal(1),retrievedOn:z.string().date(),purpose:text(300),notes:z.array(text(1000)),
  institutions:z.array(z.object({
    sourceId:z.string(),name:text(220),city:text(120),state:text(100),officialWebsite:httpsUrl,
    programmes:z.array(z.object({
      programmeName:text(180),level:z.enum(['Undergraduate','Postgraduate','Integrated']),
      durationMonths:z.number().int().min(1).max(120),durationLabel:text(60),
      programmeSourceUrl:httpsUrl,admissionsUrl:httpsUrl,retrievedOn:z.string().date(),
      studyMode:z.enum(['Full-time residential','Full-time','Full-time, on campus']).optional(),
      degree:text(180).optional(),admissionRoute:text(1000).optional(),additionalEvidenceUrls:z.array(httpsUrl).optional(),
      evidenceNote:text(1000).optional(),
    }).strict()).min(1).max(50),
  }).strict()).min(1).max(100),
}).strict();

const reviewedCohorts=[
  {label:'Cohort 2',manifest:schema.parse(cohort2Manifest),mapping:cohort2Mapping},
  {label:'Cohort 3',manifest:schema.parse(cohort3Manifest),mapping:cohort3Mapping},
];
const reviewedInstitution=sourceId=>{
  for(const cohort of reviewedCohorts){
    const institution=cohort.manifest.institutions.find(i=>i.sourceId===sourceId);
    if(institution)return {...cohort,institution};
  }
  return null;
};
const exactReviewedMapping=(context,institution,p)=>context.mapping.programmeMappings.find(m=>m.sourceId===institution.sourceId
  &&m.exactInstitutionName===institution.name&&m.exactProgrammeName===p.programmeName
  &&m.programmeSourceUrl===p.programmeSourceUrl&&m.durationMonths===p.durationMonths
  &&m.normalizedStudyMode===(p.studyMode?'Full Time':undefined)
  &&(m.level===p.level||(m.level==='Integrated'&&p.level==='Undergraduate')));

export function validateData(input) {
  const data=schema.parse(input);
  const ids=new Set();
  for (const institution of data.institutions) {
    const d=officialDomains[institution.sourceId];
    if (!d || !validHost(institution.officialWebsite,d) || ids.has(institution.sourceId)) throw new Error('Unrecognized or duplicate institution identity: '+institution.sourceId);
    ids.add(institution.sourceId);
    const context=reviewedInstitution(institution.sourceId), approved=context?.institution;
    if(approved&&(institution.name!==approved.name||institution.city!==approved.city||institution.state!==approved.state
      ||institution.officialWebsite!==approved.officialWebsite||data.retrievedOn!==context.manifest.retrievedOn)){
      throw new Error(context.label+' exact reviewed institution identity mismatch: '+institution.sourceId);
    }
    const names=new Set();
    for(const p of institution.programmes){
      if(names.has(norm(p.programmeName))) throw new Error('Duplicate programme for '+institution.sourceId);
      names.add(norm(p.programmeName));
      if(approved){
        const reviewed=approved.programmes.find(r=>r.programmeName===p.programmeName);
        if(!reviewed||JSON.stringify(reviewed)!==JSON.stringify(p)||!exactReviewedMapping(context,institution,p))
          throw new Error(context.label+' exact reviewed programme/evidence/mapping mismatch: '+institution.sourceId+' '+p.programmeName);
      }
      if(p.retrievedOn!==data.retrievedOn || p.retrievedOn>new Date().toISOString().slice(0,10)) throw new Error('Invalid evidence date');
      if(!validHost(p.programmeSourceUrl,d)) throw new Error('Programme evidence not on verified institutional domain');
      for(const u of [p.admissionsUrl,...(p.additionalEvidenceUrls??[])]) {
        if(!validHost(u,[d].flat().concat(governmentDomains)))throw new Error('Unrecognized admissions/evidence domain '+u);
      }
    }
  }
  return data;
}

// Reviewed mappings for the exact staged degrees, not fuzzy matching. A mismatch blocks the row.
const mappings=[
  [['B.Tech. in Computer Science and Engineering','B.Tech. in Computer Science & Engineering'],'b-tech-cse','B.Tech Computer Science & Engineering','engineering'],
  [['B.Tech. in Aerospace Engineering'],'b-tech-aerospace','B.Tech. in Aerospace Engineering','engineering'],
  [['B.Tech. in Mechanical Engineering'],'b-tech-mechanical','B.Tech. in Mechanical Engineering','engineering'],
  [['B.Tech. in Electrical Engineering'],'b-tech-electrical','B.Tech. in Electrical Engineering','engineering'],
  [['Post Graduate Programme in Management (PGP) – MBA','Master of Business Administration (MBA)'],'mba','Master of Business Administration (MBA)','management'],
  [['One Year MBA (MBA-PGPX)'],'mba-pgpx','One Year MBA (MBA-PGPX)','management'],
  [['Post Graduate Programme in Business Analytics (PGPBA) – MBA (Business Analytics)'],'mba-business-analytics','MBA (Business Analytics)','management'],
  [['Post Graduate Programme in Management (PGP)'],'pgp-management','Post Graduate Programme in Management (PGP)','management'],
  [['Post Graduate Programme in Finance (PGP-Finance)'],'pgp-finance','Post Graduate Programme in Finance (PGP-Finance)','management'],
  [['Master of Business Administration - Agribusiness Management (MBA-ABM)'],'mba-abm','Master of Business Administration - Agribusiness Management (MBA-ABM)','management'],
  [['Bachelor of Medicine and Bachelor of Surgery (M.B.B.S.)','Bachelor of Medicine and Bachelor of Surgery (MBBS)'],'mbbs','MBBS','medical'],
  [['B.Sc. (Hons.) Nursing'],'b-sc-hons-nursing','B.Sc. (Hons.) Nursing','nursing'],
  [['BSc Degree in Nursing'],'b-sc-nursing','B.Sc Nursing','nursing'],
  [['Bachelor of Occupational Therapy (BOT)'],'bot','Bachelor of Occupational Therapy (BOT)','paramedical'],
  [['Bachelor of Physiotherapy (BPT)'],'bpt','Bachelor of Physiotherapy (BPT)','paramedical'],
  [['B.A., LL.B. (Hons.)','B.A.LL.B.(Hons.)'],'ba-llb','BA LLB (Hons)','law','Integrated'],
  [['LL.M. (Master of Laws)','LL.M. (One Year)'],'llm','LLM','law'],
];
function mappingFor(institution,p){
  const context=reviewedInstitution(institution.sourceId);
  if(context){
    const row=exactReviewedMapping(context,institution,p);
    return row?{slug:row.canonicalCourseSlug,name:row.canonicalCourseName,categorySlug:row.categorySlug,
      level:row.level,strategy:row.strategy,exact:true}:null;
  }
  const m=mappings.find(row=>row[0].some(n=>norm(n)===norm(p.programmeName)));
  if(!m) return null;
  return {slug:m[1],name:m[2],categorySlug:m[3],level:m[4]??p.level};
}
const nirfCategoryBySourcePrefix={E:'Engineering',D:'Medical',M:'Management',L:'Law',...cohort2Mapping.nirfCategoryBySourcePrefix,...cohort3Mapping.nirfCategoryBySourcePrefix};
export function hasNirfEvidence(note, sourceId){
  const category=nirfCategoryBySourcePrefix[sourceId.split('-')[1]];
  if(!category||!officialDomains[sourceId]||typeof note!=='string')return false;
  const expected='https://www.nirfindia.org/Rankings/2025/'+category+'Ranking.html';
  return [': ', ', '].some(delimiter=>{
    const marker='('+sourceId+')'+delimiter+expected;
    const index=note.indexOf(marker);
    if(index<0)return false;
    // Only accept an exact URL terminated by whitespace, a sentence separator, or end.
    const tail=note.slice(index+marker.length);
    return /^(?:$|\s|[.;](?:\s|$))/.test(tail);
  });
}

const sameWebsite=(a,b)=>{try {
  const x=new URL(a),y=new URL(b);
  return [x,y].every(u=>u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.hash)
    &&x.hostname.replace(/^www\./,'')===y.hostname.replace(/^www\./,'')
    &&x.pathname.replace(/\/$/,'')===y.pathname.replace(/\/$/,'')&&x.search===y.search;
}catch{return false;}};
function matchesInstitutionWebsite(website,institution){
  if(sameWebsite(website,institution.officialWebsite))return true;
  return reviewedCohorts.some(({mapping})=>{
    const alias=mapping.websiteMigrationReview;
    return alias&&institution.sourceId===alias.sourceId&&institution.officialWebsite===alias.existingImportedWebsite
      &&sameWebsite(website,alias.currentOfficialWebsite);
  });
}
const affected=['colleges','courses','collegecourses','coursecategories'];
const createDatePlaceholder=new Date(0);
function assertModel(Model,doc){const err=new Model(doc).validateSync();if(err)throw new Error('Model validation failed: '+err.message);}

export function makePlan(input,docs) {
  const data=validateData(input), courses=[], relations=[], links=[], skipped=[];
  for(const i of data.institutions){
    const matches=docs.colleges.filter(c=>c.name===i.name&&c.cityName===i.city&&c.stateName===i.state&&matchesInstitutionWebsite(c.contact?.website,i)&&c.status==='published'&&c.isDeleted===false&&hasNirfEvidence(c.dataSourceNote,i.sourceId));
    const c=matches.length===1?matches[0]:null;
    for(const p of i.programmes){
      const block=reason=>skipped.push({sourceId:i.sourceId,college:i.name,programme:p.programmeName,reason});
      if(!c){block('Exact published NIRF-backed college identity not unique or unavailable');continue;}
      const m=mappingFor(i,p);
      if(!m){block('No reviewed course/category mapping; do not invent a category');continue;}
      const mode=p.studyMode?'Full Time':undefined;
      const options=[...docs.courses,...courses].filter(x=>x.slug===m.slug||norm(x.name)===norm(m.name));
      if(options.length>1){block('Ambiguous Course identity');continue;}
      let course=options[0];
      let categorySlug=m.categorySlug;
      if(m.strategy==='reuse-existing-exact-bds'){
        // Reuse only exact BDS in a unique approved legacy medical or dental category.
        // If completely absent, create in active dental, never manufacture a legacy medical identity.
        if(course){
          const categoryMatches=docs.coursecategories.filter(x=>sameId(x._id,course.category)&&x.status==='active'&&['medical','dental'].includes(x.slug));
          if(categoryMatches.length!==1){block('Existing BDS category conflicts; preserved');continue;}
          categorySlug=categoryMatches[0].slug;
        }else categorySlug='dental';
      }
      const cats=docs.coursecategories.filter(x=>x.slug===categorySlug&&x.status==='active');
      if(cats.length!==1){block('Verified course category missing/ambiguous');continue;}
      const cat=cats[0];
      if(course && ((m.exact?course.name!==m.name:norm(course.name)!==norm(m.name))||course.slug!==m.slug||course.status!=='published'||course.isDeleted!==false||!sameId(course.category,cat._id)||(m.exact&&course.categoryName!==cat.name)||course.level!==m.level||course.durationMonths!==p.durationMonths||(mode&&!course.studyModes?.includes(mode)))){
        block('Existing Course identity, publication, category, level, duration or verified mode conflicts; preserved');continue;
      }
      if(!course){
        course={_id:deterministicId('course:'+m.slug),name:m.name,slug:m.slug,slugHistory:[],category:cat._id,categoryName:cat.name,level:m.level,durationMonths:p.durationMonths,durationLabel:p.durationLabel,studyModes:mode?[mode]:[],topRecruiters:[],entranceExams:[],specializations:[],skills:[],jobRoles:[],collegeCount:0,faqs:[],highlights:[],isFeatured:false,isTrending:false,displayOrder:0,viewCount:0,status:'published',publishedAt:createDatePlaceholder,isDeleted:false,createdAt:createDatePlaceholder,updatedAt:createDatePlaceholder};
        if(docs.courses.some(x=>sameId(x._id,course._id))){block('Deterministic identifier collision');continue;}
        assertModel(Course,course);courses.push(course);
      }
      if([...docs.collegecourses,...relations].some(x=>sameId(x.college,c._id)&&sameId(x.course,course._id))){
        block('Existing CollegeCourse relation preserved (including inactive/specialized variants)');continue;
      }
      const provenance={sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn};
      for(const field of ['admissionRoute','additionalEvidenceUrls','evidenceNote'])if(p[field]!==undefined)provenance[field]=p[field];
      const relation={_id:deterministicId('relation:'+id(c._id)+':'+id(course._id)),college:c._id,collegeName:c.name,collegeSlug:c.slug,course:course._id,courseName:p.programmeName,level:m.level,durationLabel:p.durationLabel,durationMonths:p.durationMonths,...(mode?{studyMode:mode}:{}),examsAccepted:[],provenance,status:'active',createdAt:createDatePlaceholder,updatedAt:createDatePlaceholder};
      if(docs.collegecourses.some(x=>sameId(x._id,relation._id))){block('Deterministic relation identifier collision');continue;}
      assertModel(CollegeCourse,relation);relations.push(relation);
      if(!Array.isArray(c.courses)){throw new Error('College course links are not an array: '+c.name);}
      if(!c.courses.some(x=>sameId(x,course._id)))links.push({college:c._id,course:course._id});
    }
  }
  const used=courses.filter(c=>relations.some(r=>sameId(r.course,c._id)));
  for(const c of used)c.collegeCount=relations.filter(r=>sameId(r.course,c._id)).length;
  return {courses:used,relations,links,skipped};
}
// Digest only fields used by planning and material to catalogue identity.
// Full raw snapshots are still backed up and transactionally read at apply.
export function digestPlan(data,docs,plan,database){
  const pick=(row,fields)=>Object.fromEntries(fields.filter(f=>row[f]!==undefined).map(f=>[f,row[f]]));
  const snapshot={
    colleges:docs.colleges.map(row=>({...pick(row,['_id','name','slug','cityName','stateName','status','isDeleted','dataSourceNote','courses']),website:row.contact?.website??null})),
    courses:docs.courses.map(row=>pick(row,['_id','name','slug','category','categoryName','level','durationMonths','durationLabel','studyModes','status','isDeleted'])),
    coursecategories:docs.coursecategories.map(row=>pick(row,['_id','name','slug','status'])),
    collegecourses:docs.collegecourses.map(row=>pick(row,['_id','college','collegeName','collegeSlug','course','courseName','specialization','specializationName','level','durationMonths','durationLabel','studyMode','status','provenance'])),
  };
  return hash(encode({source:data,snapshot,plan,database,version:3,cohort2Mapping:hash(JSON.stringify(cohort2Mapping)),cohort2Manifest:hash(JSON.stringify(cohort2Manifest))}));
}
export function backupSnapshot(folder,database,docs,digest) {
  const root=realpathSync(process.cwd()), proposed=relative(root,resolve(folder));
  const outside=v=>v!==''&&(isAbsolute(v)||v==='..'||v.startsWith('..'+sep));
  if(!outside(proposed))throw new Error('Backup must be outside repository');
  mkdirSync(folder,{recursive:true});
  const actualFolder=realpathSync(folder), rel=relative(root,actualFolder);
  if(!outside(rel))throw new Error('Backup must be outside repository');
  const manifest=[];
  for(const [collection,rows] of Object.entries(docs)){
    const body=encode(rows), path=join(actualFolder,collection+'.ejson');
    writeFileSync(path,body,{flag:'wx',mode:0o600});
    const actual=readFileSync(path,'utf8');
    if(actual!==body||BSON.EJSON.parse(actual,{relaxed:false}).length!==rows.length)throw new Error('Backup verification failed: '+collection);
    manifest.push({collection,count:rows.length,sha256:hash(actual)});
  }
  const body=JSON.stringify({database,digest,createdAt:new Date().toISOString(),collections:manifest},null,2);
  const path=join(actualFolder,'manifest.json');writeFileSync(path,body,{flag:'wx',mode:0o600});
  if(readFileSync(path,'utf8')!==body)throw new Error('Backup manifest verification failed');
  return manifest;
}
function liveDoc(row,now){return {...row,createdAt:now,updatedAt:now,...(row.publishedAt?{publishedAt:now}:{})};}
async function readSnapshot(db,session){
  const docs={};for(const name of affected)docs[name]=await db.collection(name).find({},{session}).sort({_id:1}).toArray();return docs;
}
async function assertUniqueIndexes(db){
  const expected={courses:['slug'],collegecourses:['college','course','specialization']};
  for(const [name,keys] of Object.entries(expected)){
    const indexes=await db.collection(name).indexes();
    if(!indexes.some(i=>i.unique&&!i.sparse&&!i.partialFilterExpression&&JSON.stringify(Object.keys(i.key))===JSON.stringify(keys)))throw new Error('Required unique index missing/a different condition: '+name+' '+keys.join(','));
  }
}
export async function runProgrammeImportTransaction({db,session,data,database,apply=false,expected,folder}){
  if(apply&&(!expected||!(/^[a-f0-9]{64}$/.test(expected))||!folder))throw new Error('--apply requires --expect-digest and --backup-dir outside repository');
  try{
      if(apply)await assertUniqueIndexes(db);
      session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
      const docs=await readSnapshot(db,session), plan=makePlan(data,docs), digest=digestPlan(data,docs,plan,database);
      const summary={database,mode:apply?'apply':'dry-run',digest,newCourses:plan.courses.map(x=>({name:x.name,slug:x.slug})),newRelations:plan.relations.map(x=>({college:x.collegeName,programme:x.courseName,mode:x.studyMode??'unknown',durationMonths:x.durationMonths})),collegeCourseLinks:plan.links.length,skipped:plan.skipped};
      if(!apply){await session.abortTransaction(); return summary;}
      if(digest!==expected)throw new Error('Snapshot/source/plan changed; rerun dry-run and review the new digest');
      if(!plan.relations.length)throw new Error('No new relations; nothing written');
      const backup=backupSnapshot(resolve(folder),database,docs,digest), now=new Date();
      for(const [collection,rows] of [['courses',plan.courses],['collegecourses',plan.relations]]){
        if(rows.length&&(await db.collection(collection).insertMany(rows.map(r=>liveDoc(r,now)),{session,ordered:true})).insertedCount!==rows.length)throw new Error('Unexpected insert count: '+collection);
      }
      for(const link of plan.links){
        const result=await db.collection('colleges').updateOne({_id:link.college,status:'published',isDeleted:false},{$addToSet:{courses:link.course}},{session});
        if(result.matchedCount!==1||result.modifiedCount!==1)throw new Error('College association changed during import');
      }
      await session.commitTransaction();
      for(const [collection,rows] of [['courses',plan.courses],['collegecourses',plan.relations]]){
        if(rows.length&&await db.collection(collection).countDocuments({_id:{$in:rows.map(r=>r._id)}})!==rows.length)throw new Error('Post-commit verification failed: '+collection);
      }
      for(const link of plan.links) if(!await db.collection('colleges').findOne({_id:link.college,courses:link.course},{projection:{_id:1}}))throw new Error('Post-commit association verification failed');
      return {...summary,verifiedInserted:true,backup};
  }catch(err){if(session.inTransaction())await session.abortTransaction();throw err;}
}
async function main(){
  const args=process.argv.slice(2), get=key=>args.find(x=>x.startsWith('--'+key+'='))?.slice(key.length+3);
  if(args.some(a=>!/^--(?:file|database|expect-digest|backup-dir)=/.test(a)&&a!=='--apply'))throw new Error('Unknown flag');
  const apply=args.includes('--apply'), database=get('database'), expected=get('expect-digest'), folder=get('backup-dir');
  if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit --database and temporary MONGODB_URI required');
  if(apply&&(!expected||!(/^[a-f0-9]{64}$/.test(expected))||!folder))throw new Error('--apply requires --expect-digest and --backup-dir outside repository');
  const data=validateData(JSON.parse(readFileSync(get('file')??'data/verified/programmes-1.json','utf8').replace(/^\uFEFF/,'') ));
  const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:15000});
  try{
    await client.connect();
    const db=client.db(database), session=client.startSession();
    try{
      const summary=await runProgrammeImportTransaction({db,session,data,database,apply,expected,folder});
      console.log(JSON.stringify(summary,null,2));
    }catch(err){if(session.inTransaction())await session.abortTransaction(); throw err;}finally{await session.endSession();}
  }finally{await client.close();}
}
if(process.argv[1]&&resolve(process.argv[1])===resolve(fileURLToPath(import.meta.url)))main().catch(e=>{console.error(e.message);process.exitCode=1;});
