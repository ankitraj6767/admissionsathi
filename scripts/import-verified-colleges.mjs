import { readFileSync, mkdirSync, writeFileSync, realpathSync } from 'node:fs';
import { resolve, join, relative, isAbsolute, sep } from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { MongoClient, ObjectId, BSON } from 'mongodb';
import { z } from 'zod';

const url = z.string().url().refine(value => {
  const parsed = new URL(value);
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password && !parsed.port;
});
const rowsSchema = z.object({
  schemaVersion: z.literal(1),
  retrievedOn: z.string().date(),
  notes: z.array(z.string()),
  institutions: z.array(z.object({
    sourceId: z.string().regex(/^IR-[A-Z]+-[A-Z]+-\d+$/),
    name: z.string().min(1).max(220),
    city: z.string().min(1).max(120),
    state: z.string().min(1).max(100),
    rank: z.number().int().positive(),
    score: z.number().min(0).max(100),
    website: url,
    ownership: z.enum(['Government','Private','Government-Aided','Deemed','Autonomous','Public-Private']),
    ownershipSource: url,
    category: z.enum(['Engineering','Medical','Management','University','Law','Pharmacy','Dental','Architecture and Planning','Agriculture and Allied Sectors','College']),
    categorySlug: z.enum(['engineering','management','medical','law','pharmacy','dental','architecture','agriculture']).nullable(),
    rankingYear: z.literal(2025),
    rankingSource: url,
  }).strict()).min(1).max(1000),
}).strict().superRefine((data, ctx) => {
  const seen = new Set();
  for (const [i, row] of data.institutions.entries()) {
    if (row.rankingSource !== 'https://www.nirfindia.org/Rankings/2025/' + ({'Architecture and Planning':'Architecture','Agriculture and Allied Sectors':'Agriculture'}[row.category] ?? row.category) + 'Ranking.html')
      ctx.addIssue({ code:'custom', path:['institutions',i,'rankingSource'], message:'Ranking source must match official category and year.' });
    if (seen.has(row.sourceId)) ctx.addIssue({ code:'custom', path:['institutions',i,'sourceId'], message:'Duplicate NIRF ID.' });
    seen.add(row.sourceId);
    const expectedSlug = ({Engineering:'engineering',Medical:'medical',Management:'management',Law:'law',Pharmacy:'pharmacy',Dental:'dental','Architecture and Planning':'architecture','Agriculture and Allied Sectors':'agriculture'})[row.category] ?? null;
    if (row.categorySlug !== null && row.categorySlug !== expectedSlug) ctx.addIssue({ code:'custom', path:['institutions',i,'categorySlug'], message:'Category mapping must match the official ranking category.' });
  }
});
const demoNotice = 'Demonstration data \u2014 figures shown are illustrative samples for development and must be replaced with verified information before production use.';
const slugify = value => value.toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9\s-]/g,'').trim().replace(/\s+/g,'-').replace(/-+/g,'-').slice(0,120);
const stateMeta = {
  Chandigarh: { code:'CH', region:'North', isUnionTerritory:true },
  Puducherry:{ code:'PY', region:'South', isUnionTerritory:true },
  'Jammu and Kashmir':{ code:'JK', region:'North', isUnionTerritory:true },
  // Official India directory code HP; Survey of India locates the state in the North.
  'Himachal Pradesh':{ code:'HP', region:'North', isUnionTerritory:false },
  // Government state codes and Ministry of Development of North Eastern Region classification.
  Meghalaya:{ code:'ML', region:'North-East', isUnionTerritory:false },
  Mizoram:{ code:'MZ', region:'North-East', isUnionTerritory:false },
  Manipur:{ code:'MN', region:'North-East', isUnionTerritory:false },
};
const affected = ['colleges','rankings','states','cities','coursecategories'];
const categoryMeta={dental:'Dental',architecture:'Architecture and Planning',agriculture:'Agriculture and Allied Sectors'};

const hash = body => createHash('sha256').update(body).digest('hex');
const encode = value => BSON.EJSON.stringify(value, { relaxed: false });
const deterministicId = key => new ObjectId(hash('verified-college-v2:'+key).slice(0,24));

export function validateCollegeCohort(input) {
    const data=rowsSchema.parse(input);
    const todayInIndia=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
    if(data.retrievedOn>todayInIndia) throw new Error('Future evidence retrieval date');
    const identities=new Set();
    for(const row of data.institutions) {
        const sourceNote='Identity and ownership reviewed; NIRF '+row.rankingYear+' '+row.category+' #'+row.rank+' ('+row.sourceId+'): '+row.rankingSource+'. Ownership: '+row.ownershipSource+'. Other profile metrics not verified.';
        if(sourceNote.length>400) throw new Error('Source note too long for '+row.name);
        const identity=slugify(row.name+' '+row.city);
        if(identities.has(identity)) throw new Error('Duplicate institution and city identity: '+row.name);
        identities.add(identity);
    }
    return data;
}

// NIRF's 2025 Law table has two independently reviewed rows with the
// exact same printed name. Allow only the exact known campus/source-ID pair,
// never a blanket name-collision exception. The linked existing ranking and
// its published profile must attest the other campus's original identity.
const reviewedSameNameLawCampuses = Object.freeze({
  'IR-L-U-0111': { city:'New Delhi', state:'Delhi', rank:2, website:'https://nludelhi.ac.in/' },
  'IR-L-U-0358': { city:'Cuttack', state:'Odisha', rank:15, website:'https://nluo.ac.in/' },
});
const lawRankingSource = 'https://www.nirfindia.org/Rankings/2025/LawRanking.html';

function isReviewedDistinctRankingCampus(row, ranking, colleges) {
  if(row.name!=='National Law University'||row.category!=='Law'||row.rankingYear!==2025||row.rankingSource!==lawRankingSource) return false;
  const candidate=reviewedSameNameLawCampuses[row.sourceId];
  if(!candidate||row.city!==candidate.city||row.state!==candidate.state||row.rank!==candidate.rank||row.website!==candidate.website) return false;
  if(ranking.collegeName!==row.name||ranking.status!=='active'||ranking.sourceUrl!==lawRankingSource) return false;
  const other=Object.entries(reviewedSameNameLawCampuses).find(([sourceId,campus])=>sourceId!==row.sourceId&&campus.rank===ranking.rank);
  if(!other) return false;
  const [sourceId,campus]=other;
  if(ranking.college==null) return false;
  const matches=colleges.filter(c=>c._id!=null&&String(c._id)===String(ranking.college));
  if(matches.length!==1) return false;
  const c=matches[0];
  const sourcePrefix='Identity and ownership reviewed; NIRF 2025 Law #'+campus.rank+' ('+sourceId+'): '+lawRankingSource+'. Ownership: ';
  return c.status==='published'&&c.isDeleted!==true&&c.name===row.name&&
    c.slug===slugify(row.name+' '+campus.city)&&c.cityName===campus.city&&c.stateName===campus.state&&
    c.contact?.website===campus.website&&typeof c.dataSourceNote==='string'&&c.dataSourceNote.startsWith(sourcePrefix);
}

function assertRankingAvailable(row, existingRankings, existingColleges) {
  for(const ranking of existingRankings) {
    if(ranking.publisher!=='NIRF'||ranking.year!==row.rankingYear||ranking.categoryName!==row.category) continue;
    // The database has a unique publisher/year/category/rank index. Reject a
    // conflicting rank slot in preview, not after opening a write transaction.
    if(ranking.rank===row.rank) throw new Error('Existing ranking slot needs identity reconciliation: '+row.name);
    if(String(ranking.collegeName).toLowerCase()===row.name.toLowerCase()&&!isReviewedDistinctRankingCampus(row,ranking,existingColleges)) {
      throw new Error('Existing ranking needs identity reconciliation: '+row.name);
    }
  }
}

export function planCollegeCohort(input, docs) {
  const data=validateCollegeCohort(input);
  const categories=docs.coursecategories.filter(row=>row.status==='active');
  const planned={states:[],cities:[],coursecategories:[],colleges:[],rankings:[]};
  const skipped=[];
  const now=new Date(0);
  for(const row of data.institutions) {
    const slug=slugify(row.name+' '+row.city);
    const same=docs.colleges.filter(c=>c.slug===slug || (String(c.name).toLowerCase()===row.name.toLowerCase() && c.cityName===row.city) || (typeof c.dataSourceNote==='string' && c.dataSourceNote.includes('('+row.sourceId+')')));
    if(same.length) { skipped.push({name:row.name,reason:'Existing identity preserved; no overwrite'});continue; }
    let state=[...docs.states,...planned.states].find(s=>s.name===row.state && s.status==='active');
    if(!state) {
      if(!stateMeta[row.state]) {skipped.push({name:row.name,reason:'No verified state mapping'});continue;}
      state={_id:deterministicId('state:'+row.state),name:row.state,slug:slugify(row.state),...stateMeta[row.state],collegeCount:0,displayOrder:0,isFeatured:false,status:'active',createdAt:now,updatedAt:now};
      if(docs.states.some(s=>s.slug===state.slug || s.name===state.name)) throw new Error('State slug/name conflict: '+state.name);
      planned.states.push(state);
    }
    let city=[...docs.cities,...planned.cities].find(c=>c.name===row.city && String(c.state)===String(state._id) && c.status==='active');
    if(!city) {
      let citySlug=slugify(row.city);
      if([...docs.cities,...planned.cities].some(c=>c.slug===citySlug)) citySlug=slugify(row.city+' '+row.state+' territory');
      if([...docs.cities,...planned.cities].some(c=>c.slug===citySlug)) throw new Error('City slug conflict: '+citySlug);
      city={_id:deterministicId('city:'+row.city+':'+row.state),name:row.city,slug:citySlug,state:state._id,stateName:state.name,...(row.city==='Delhi'?{isMetro:true}:{}),collegeCount:0,isFeatured:false,displayOrder:0,status:'active',createdAt:now,updatedAt:now};
      planned.cities.push(city);
    }
    let category=[...categories,...planned.coursecategories].find(c=>c.slug===row.categorySlug);
    if(!category && row.categorySlug && categoryMeta[row.categorySlug]) {
      if(docs.coursecategories.some(c=>c.slug===row.categorySlug || c.name===categoryMeta[row.categorySlug])) throw new Error('Category conflict: '+row.categorySlug);
      category={_id:deterministicId('category:'+row.categorySlug),slug:row.categorySlug,name:categoryMeta[row.categorySlug],icon:'GraduationCap',themeColor:'navy',collegeCount:0,courseCount:0,isFeatured:true,displayOrder:0,status:'active',createdAt:now,updatedAt:now};
      planned.coursecategories.push(category);
    }
    const sourceNote='Identity and ownership reviewed; NIRF '+row.rankingYear+' '+row.category+' #'+row.rank+' ('+row.sourceId+'): '+row.rankingSource+'. Ownership: '+row.ownershipSource+'. Other profile metrics not verified.';
    if(sourceNote.length>400) throw new Error('Source note too long for '+row.name);
    const college={_id:deterministicId('college:'+row.sourceId),name:row.name,slug,aliases:[],slugHistory:[],description:'Source-linked institution profile. NIRF '+row.rankingYear+' '+row.category+' rank #'+row.rank+'. Visit the official website for current programme and admission details.',gallery:[],state:state._id,stateName:state.name,city:city._id,cityName:city.name,ownership:row.ownership,approvals:[],accreditation:[],categories:category?[category._id]:[],courses:[],examsAccepted:[],studyModes:[],feeRange:{currency:'INR'},ranking:{nirfCategory:row.rank,nirfCategoryName:row.category,year:row.rankingYear},rating:{overall:0,placement:0,faculty:0,infrastructure:0,campusLife:0,valueForMoney:0,count:0},placement:{topRecruiters:[]},facilities:[],contact:{website:row.website},faqs:[],highlights:[],isFeatured:row.rank<=3,isTrending:false,isVerified:false,isSponsored:false,displayOrder:row.rank,viewCount:0,compareCount:0,savedCount:0,leadCount:0,status:'published',publishedAt:now,isDeleted:false,dataSourceNote:sourceNote,createdAt:now,updatedAt:now};
    assertRankingAvailable(row,[...docs.rankings,...planned.rankings],[...docs.colleges,...planned.colleges]);
    planned.colleges.push(college);
    planned.rankings.push({_id:deterministicId('ranking:'+row.sourceId+':'+row.rankingYear),publisher:'NIRF',year:row.rankingYear,categoryName:row.category,college:college._id,collegeName:college.name,rank:row.rank,score:row.score,sourceUrl:row.rankingSource,status:'active',createdAt:now,updatedAt:now});
  }

  for(const name of affected) {
      const ids=new Set(docs[name].map(x=>String(x._id)));
      for(const row of planned[name]) {
          const key=String(row._id);
          if(ids.has(key)) throw new Error('Deterministic identity collision: '+name);
          ids.add(key);
      }
  }
  return {planned,skipped};
}

const identityFields={
    colleges:['_id','name','slug','cityName','stateName','status','isDeleted','dataSourceNote'],
    rankings:['_id','publisher','year','categoryName','college','collegeName','rank','score','sourceUrl','status'],
    states:['_id','name','slug','status','code','region','isUnionTerritory'],
    cities:['_id','name','slug','status','state','stateName'],
    coursecategories:['_id','name','slug','status'],
};
export function collegeCohortDigest(data,docs,plan,database) {
    const snapshot=Object.fromEntries(affected.map(name=>[name,docs[name].map(row=>({
        ...Object.fromEntries(identityFields[name].filter(key=>row[key]!==undefined).map(key=>[key,row[key]])),
        ...(name==='colleges'?{website:row.contact?.website??null}:{}),
    }))]));
    return hash(encode({version:3,database,source:validateCollegeCohort(data),snapshot,plan}));
}

export function backupCollegeSnapshot(backupArg,database,docs,digest) {
  const root=realpathSync(process.cwd());
  const outside=folder=>{const rel=relative(root,folder);return rel!==''&&(isAbsolute(rel)||rel==='..'||rel.startsWith('..'+sep));};
  const folder=resolve(backupArg);
  if(!outside(folder))throw new Error('Backup directory must be outside repo.');
  mkdirSync(folder,{recursive:true});
  const actualFolder=realpathSync(folder);
  if(!outside(actualFolder))throw new Error('Backup directory must be outside repo.');
  const manifest=[];
  for(const [collection,rows] of Object.entries(docs)) {
    const target=join(actualFolder,collection+'.ejson');
    const body=encode(rows);
    writeFileSync(target,body,{flag:'wx',mode:0o600});
    const actual=readFileSync(target,'utf8');
    if(actual!==body||BSON.EJSON.parse(actual,{relaxed:false}).length!==rows.length)throw new Error('Backup verification failed '+collection);
    manifest.push({collection,count:rows.length,sha256:hash(actual)});
  }
  const path=join(actualFolder,'manifest.json');
  const body=JSON.stringify({database,digest,createdAt:new Date().toISOString(),collections:manifest},null,2);
  writeFileSync(path,body,{flag:'wx',mode:0o600});
  if(readFileSync(path,'utf8')!==body)throw new Error('Backup manifest verification failed');
  return manifest;
}

async function readSnapshot(db,session) {
    const docs={};
    for(const name of affected)docs[name]=await db.collection(name).find({},{session}).sort({_id:1}).toArray();
    return docs;
}
function actualDates(row,now) {
    return {...row,createdAt:now,updatedAt:now,...(row.publishedAt?{publishedAt:now}:{})};
}

async function main() {
  const args=process.argv.slice(2), get=key=>args.find(arg=>arg.startsWith('--'+key+'='))?.slice(key.length+3);
  if(args.some(arg=>!/^--(?:file|backup-dir|database|expect-digest)=/.test(arg)&&!['--apply','--validate-only'].includes(arg)))throw new Error('Unknown flag');
  const data=validateCollegeCohort(JSON.parse(readFileSync(get('file')??'data/verified/nirf-2025-cohort.json','utf8').replace(/^\uFEFF/,'')));
  const apply=args.includes('--apply');
  if(args.includes('--validate-only')) {
    if(apply)throw new Error('--validate-only cannot be combined with --apply.');
    console.log(JSON.stringify({mode:'validate-only',rows:data.institutions.length,schemaValid:true,databaseConnected:false},null,2));
    return;
  }
  const database=get('database'), backupDir=get('backup-dir'), expectDigest=get('expect-digest');
  if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit --database and temporary MONGODB_URI required.');
  if(apply&&(!backupDir||!expectDigest||!/^[a-f0-9]{64}$/.test(expectDigest)))throw new Error('--apply requires --expect-digest and --backup-dir outside repository');
  const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:20000});
  try {
    await client.connect();
    const db=client.db(database),session=client.startSession();
    try {
      session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
      const docs=await readSnapshot(db,session);
      const plan=planCollegeCohort(data,docs),{planned,skipped}=plan;
      const digest=collegeCohortDigest(data,docs,plan,database);
      const summary={database,mode:apply?'apply':'dry-run',digest,newRecords:Object.fromEntries(Object.entries(planned).map(([name,rows])=>[name,rows.length])),demoColleges:docs.colleges.filter(x=>x.dataSourceNote===demoNotice).length,skipped,profiles:planned.colleges.map(x=>({name:x.name,slug:x.slug,category:x.ranking.nirfCategoryName,rank:x.ranking.nirfCategory}))};
      if(!apply){await session.abortTransaction();console.log(JSON.stringify(summary,null,2));return;}
      if(digest!==expectDigest)throw new Error('Catalogue snapshot or source changed since preview; rerun and review the dry run.');
      if(!planned.colleges.length){await session.abortTransaction();console.log(JSON.stringify({...summary,verifiedInserted:false},null,2));return;}
      const manifest=backupCollegeSnapshot(backupDir,database,docs,digest),now=new Date();
      // Snapshot and backup are the exact reviewed identity set; no automatic retry
      // with a different snapshot or backup. Unique slugs/identifiers prevent a
      // competing same-identity insert from silently overwriting existing data.
      for(const name of affected)if(planned[name].length) {
        const result=await db.collection(name).insertMany(planned[name].map(row=>actualDates(row,now)),{session,ordered:true});
        if(result.insertedCount!==planned[name].length)throw new Error('Unexpected insert count for '+name);
      }
      await session.commitTransaction();
      for(const name of affected)if(planned[name].length){
        const count=await db.collection(name).countDocuments({_id:{$in:planned[name].map(x=>x._id)}});
        if(count!==planned[name].length)throw new Error('Post-commit verification mismatch '+name);
      }
      console.log(JSON.stringify({...summary,verifiedInserted:true,backup:manifest},null,2));
    } finally {
      if(session.inTransaction())await session.abortTransaction();
      await session.endSession();
    }
  } finally {await client.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
    main().catch(error=>{
        const message=(error instanceof Error?error.message:'Unknown error').replace(/mongodb(?:\+srv)?:\/\/[^\s'"]+/gi,'[redacted database connection]');
        console.error('Verified college import did not complete. '+message);
        process.exitCode=1;
    });
}
