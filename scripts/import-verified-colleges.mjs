import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { MongoClient, ObjectId, BSON } from 'mongodb';
import { z } from 'zod';

const url = z.string().url().refine(value => {
  const parsed = new URL(value);
  return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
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
};
const affected = ['colleges','rankings','states','cities','coursecategories'];
const categoryMeta={dental:'Dental',architecture:'Architecture and Planning',agriculture:'Agriculture and Allied Sectors'};
const apply = process.argv.includes('--apply');
const file = process.argv.find(arg=>arg.startsWith('--file='))?.slice(7) ?? 'data/verified/nirf-2025-cohort.json';
const backupArg = process.argv.find(arg=>arg.startsWith('--backup-dir='))?.slice(13);
const dbName = process.argv.find(arg=>arg.startsWith('--database='))?.slice(11);
const data = rowsSchema.parse(JSON.parse(readFileSync(file,'utf8').replace(/^\uFEFF/,'')));
if (process.argv.includes('--validate-only')) {
  if (apply) throw new Error('--validate-only cannot be combined with --apply.');
  for (const row of data.institutions) {
    const sourceNote='Identity and ownership reviewed; NIRF '+row.rankingYear+' '+row.category+' #'+row.rank+' ('+row.sourceId+'): '+row.rankingSource+'. Ownership: '+row.ownershipSource+'. Other profile metrics not verified.';
    if(sourceNote.length>400) throw new Error('Source note too long for '+row.name);
  }
  console.log(JSON.stringify({mode:'validate-only',rows:data.institutions.length,schemaValid:true,databaseConnected:false},null,2));
  process.exit(0);
}
if (!dbName || !process.env.MONGODB_URI) throw new Error('Explicit --database and temporary MONGODB_URI required.');
if (apply && !backupArg) throw new Error('--apply requires --backup-dir outside repository.');
const client = new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:20000});
function backup(dbDocs) {
  const folder = resolve(backupArg);
  const relativePath = relative(process.cwd(), folder);
  if (!relativePath.startsWith('..') && !relativePath.startsWith('/') && !relativePath.includes(':'))
    throw new Error('Backup directory must be outside repo.');
  mkdirSync(folder,{recursive:true});
  const manifest = [];
  for (const [collection,docs] of Object.entries(dbDocs)) {
    const target = join(folder,collection+'.ejson');
    const body = BSON.EJSON.stringify(docs,{relaxed:false});
    writeFileSync(target,body,{flag:'wx',mode:0o600});
    const actual = readFileSync(target,'utf8');
    if (BSON.EJSON.parse(actual).length !== docs.length || actual !== body) throw new Error('Backup verification failed '+collection);
    manifest.push({collection,count:docs.length,sha256:createHash('sha256').update(actual).digest('hex')});
  }
  writeFileSync(join(folder,'manifest.json'),JSON.stringify({database:dbName,createdAt:new Date().toISOString(),collections:manifest},null,2),{flag:'wx',mode:0o600});
  return manifest;
}
try {
  await client.connect();
  const db=client.db(dbName);
  const docs=Object.fromEntries(await Promise.all(affected.map(async name=>[name,await db.collection(name).find({}).toArray()])));
  const categories=docs.coursecategories.filter(row=>row.status==='active');
  const planned={states:[],cities:[],coursecategories:[],colleges:[],rankings:[]};
  const skipped=[];
  const now=new Date();
  for(const row of data.institutions) {
    const slug=slugify(row.name+' '+row.city);
    const same=docs.colleges.filter(c=>c.slug===slug || (String(c.name).toLowerCase()===row.name.toLowerCase() && c.cityName===row.city));
    if(same.length) { skipped.push({name:row.name,reason:'Existing identity preserved; no overwrite'});continue; }
    let state=[...docs.states,...planned.states].find(s=>s.name===row.state && s.status==='active');
    if(!state) {
      if(!stateMeta[row.state]) {skipped.push({name:row.name,reason:'No verified state mapping'});continue;}
      state={_id:new ObjectId(),name:row.state,slug:slugify(row.state),...stateMeta[row.state],collegeCount:0,displayOrder:0,isFeatured:false,status:'active',createdAt:now,updatedAt:now};
      if(docs.states.some(s=>s.slug===state.slug || s.name===state.name)) throw new Error('State slug/name conflict: '+state.name);
      planned.states.push(state);
    }
    let city=[...docs.cities,...planned.cities].find(c=>c.name===row.city && String(c.state)===String(state._id) && c.status==='active');
    if(!city) {
      let citySlug=slugify(row.city);
      if([...docs.cities,...planned.cities].some(c=>c.slug===citySlug)) citySlug=slugify(row.city+' '+row.state+' territory');
      if([...docs.cities,...planned.cities].some(c=>c.slug===citySlug)) throw new Error('City slug conflict: '+citySlug);
      city={_id:new ObjectId(),name:row.city,slug:citySlug,state:state._id,stateName:state.name,...(row.city==='Delhi'?{isMetro:true}:{}),collegeCount:0,isFeatured:false,displayOrder:0,status:'active',createdAt:now,updatedAt:now};
      planned.cities.push(city);
    }
    let category=[...categories,...planned.coursecategories].find(c=>c.slug===row.categorySlug);
    if(!category && row.categorySlug && categoryMeta[row.categorySlug]) {
      if(docs.coursecategories.some(c=>c.slug===row.categorySlug || c.name===categoryMeta[row.categorySlug])) throw new Error('Category conflict: '+row.categorySlug);
      category={_id:new ObjectId(),slug:row.categorySlug,name:categoryMeta[row.categorySlug],icon:'GraduationCap',themeColor:'navy',collegeCount:0,courseCount:0,isFeatured:true,displayOrder:0,status:'active',createdAt:now,updatedAt:now};
      planned.coursecategories.push(category);
    }
    const sourceNote='Identity and ownership reviewed; NIRF '+row.rankingYear+' '+row.category+' #'+row.rank+' ('+row.sourceId+'): '+row.rankingSource+'. Ownership: '+row.ownershipSource+'. Other profile metrics not verified.';
    if(sourceNote.length>400) throw new Error('Source note too long for '+row.name);
    const college={_id:new ObjectId(),name:row.name,slug,aliases:[],slugHistory:[],description:'Source-linked institution profile. NIRF '+row.rankingYear+' '+row.category+' rank #'+row.rank+'. Visit the official website for current programme and admission details.',gallery:[],state:state._id,stateName:state.name,city:city._id,cityName:city.name,ownership:row.ownership,approvals:[],accreditation:[],categories:category?[category._id]:[],courses:[],examsAccepted:[],studyModes:[],feeRange:{currency:'INR'},ranking:{nirfCategory:row.rank,nirfCategoryName:row.category,year:row.rankingYear},rating:{overall:0,placement:0,faculty:0,infrastructure:0,campusLife:0,valueForMoney:0,count:0},placement:{topRecruiters:[]},facilities:[],contact:{website:row.website},faqs:[],highlights:[],isFeatured:row.rank<=3,isTrending:false,isVerified:false,isSponsored:false,displayOrder:row.rank,viewCount:0,compareCount:0,savedCount:0,leadCount:0,status:'published',publishedAt:now,isDeleted:false,dataSourceNote:sourceNote,createdAt:now,updatedAt:now};
    planned.colleges.push(college);
    planned.rankings.push({_id:new ObjectId(),publisher:'NIRF',year:row.rankingYear,categoryName:row.category,college:college._id,collegeName:college.name,rank:row.rank,score:row.score,sourceUrl:row.rankingSource,status:'active',createdAt:now,updatedAt:now});
  }
  const summary={database:dbName,mode:apply?'apply':'dry-run',newRecords:Object.fromEntries(Object.entries(planned).map(([name,rows])=>[name,rows.length])),demoColleges:docs.colleges.filter(x=>x.dataSourceNote===demoNotice).length,skipped,profiles:planned.colleges.map(x=>({name:x.name,slug:x.slug,category:x.ranking.nirfCategoryName,rank:x.ranking.nirfCategory}))};
  if(!apply) {console.log(JSON.stringify(summary,null,2));}
  else {
    if(!planned.colleges.length) throw new Error('No new verified colleges to insert; nothing written.');
    const manifest=backup(docs);
    const session=client.startSession();
    try {
      await session.withTransaction(async()=>{
        for(const name of affected) if(planned[name].length){
          const result=await db.collection(name).insertMany(planned[name],{session,ordered:true});
          if(result.insertedCount!==planned[name].length) throw new Error('Unexpected insert count for '+name);
        }
      });
    } finally {await session.endSession();}
    for(const name of affected) if(planned[name].length) {
      const count=await db.collection(name).countDocuments({_id:{$in:planned[name].map(x=>x._id)}});
      if(count!==planned[name].length) throw new Error('Post-commit verification mismatch '+name);
    }
    console.log(JSON.stringify({...summary,verifiedInserted:true,backup:manifest},null,2));
  }
} finally { await client.close(); }
