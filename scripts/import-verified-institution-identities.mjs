import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { MongoClient, ObjectId, BSON } from 'mongodb';
import { z } from 'zod';
import { backupCollegeSnapshot } from './import-verified-colleges.mjs';

const read = file => JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8').replace(/^\uFEFF/,''));
const reviewed = read('official-institution-identities-1.json');
const reviewed2 = read('official-institution-identities-2.json');
const reviewed3 = read('official-institution-identities-3.json');
const reviewed4 = read('official-institution-identities-4.json');
const reviewed5 = read('official-institution-identities-5.json');
const reviewed6 = read('official-institution-identities-6.json');
const nongovernment = read('official-nongovernment-institution-identities-1.json').institutions;
const reviewedCohorts = [reviewed,reviewed2,reviewed3,reviewed4,reviewed5,reviewed6];
const reviewedRows = reviewedCohorts.flatMap(cohort=>cohort.institutions);
const ranked = ['nirf-2025-cohort.json','nirf-2025-cohort-2.json','nirf-2025-cohort-3.json','nirf-2025-cohort-4.json','nirf-2025-cohort-5.json'].flatMap(file=>read(file).institutions);
const txt = max => z.string().trim().min(1).max(max);
const https = z.string().url().refine(raw=>{const u=new URL(raw);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port;});
const stateMeta={
  Delhi:{code:'DL',region:'North',isUnionTerritory:true},
  'Arunachal Pradesh':{code:'AR',region:'North-East',isUnionTerritory:false},
  Nagaland:{code:'NL',region:'North-East',isUnionTerritory:false},
  Sikkim:{code:'SK',region:'North-East',isUnionTerritory:false},
  Tripura:{code:'TR',region:'North-East',isUnionTerritory:false},
  Manipur:{code:'MN',region:'North-East',isUnionTerritory:false},
  Mizoram:{code:'MZ',region:'North-East',isUnionTerritory:false},
  Meghalaya:{code:'ML',region:'North-East',isUnionTerritory:false},
  Goa:{code:'GA',region:'West',isUnionTerritory:false},
  'Andhra Pradesh':{code:'AP',region:'South',isUnionTerritory:false},
  Odisha:{code:'OD',region:'East',isUnionTerritory:false},
  Chhattisgarh:{code:'CG',region:'Central',isUnionTerritory:false},
  Jharkhand:{code:'JH',region:'East',isUnionTerritory:false},
  Uttarakhand:{code:'UK',region:'North',isUnionTerritory:false},
  'Himachal Pradesh':{code:'HP',region:'North',isUnionTerritory:false},
  'Jammu and Kashmir':{code:'JK',region:'North',isUnionTerritory:true},
  Ladakh:{code:'LA',region:'North',isUnionTerritory:true},
  Bihar:{code:'BR',region:'East',isUnionTerritory:false},
  'Madhya Pradesh':{code:'MP',region:'Central',isUnionTerritory:false},
  Haryana:{code:'HR',region:'North',isUnionTerritory:false},
  Assam:{code:'AS',region:'North-East',isUnionTerritory:false},
  Punjab:{code:'PB',region:'North',isUnionTerritory:false},
  'Uttar Pradesh':{code:'UP',region:'North',isUnionTerritory:false},
  Telangana:{code:'TG',region:'South',isUnionTerritory:false},
  'West Bengal':{code:'WB',region:'East',isUnionTerritory:false},
  Maharashtra:{code:'MH',region:'West',isUnionTerritory:false},
  Gujarat:{code:'GJ',region:'West',isUnionTerritory:false},
  Kerala:{code:'KL',region:'South',isUnionTerritory:false},
  Karnataka:{code:'KA',region:'South',isUnionTerritory:false},
};
const exactGovernmentHosts=new Set(['www.education.gov.in','www.mohfw.gov.in','www.goa.gov.in','pmssy.mohfw.gov.in','www.ugc.gov.in','dhe.odisha.gov.in','www.pmssy.mohfw.gov.in','highereducation.ladakh.gov.in','www.dpiit.gov.in','icar.gov.in']);
const host=raw=>{try {return new URL(raw).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
const domainMatch=(value,domain)=>Boolean(value&&domain&&(value===domain||value.endsWith('.'+domain)));
const normal=value=>String(value??'').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9]+/g,' ').trim();
const slugify=value=>normal(value).replace(/ /g,'-').slice(0,120);
const hash=body=>createHash('sha256').update(body).digest('hex');
const encode=value=>BSON.EJSON.stringify(value,{relaxed:false});
const detId=key=>new ObjectId(hash('verified-college-v2:'+key).slice(0,24));
const names=row=>new Set([row.name,...row.aliases].map(normal));
const domains=row=>[host(row.website),...row.legacyDomains];
const sourceNote=row=>'Official institution identity ('+row.sourceId+'): '+row.governmentSource+'. Campus: '+row.locationSource+'. Rank and other metrics not verified.';
const marker=row=>'Official institution identity ('+row.sourceId+'): ';

const rowSchema=z.object({
  sourceId:z.string().regex(/^issuer-[a-z0-9-]+$/),name:txt(220),city:txt(120),state:z.enum(Object.keys(stateMeta)),
  ownership:z.literal('Government'),category:z.enum(['Engineering','Medical','University','Design','Science']),
  categorySlug:z.enum(['engineering','medical']).nullable(),website:https,governmentSource:https,locationSource:https,
  aliases:z.array(txt(220)).max(8),legacyDomains:z.array(z.string().regex(/^[a-z0-9.-]+\.[a-z]{2,}$/)).max(5),locationNote:txt(350),
}).strict();
const schema=z.object({
  schemaVersion:z.literal(1),retrievedOn:z.enum(['2026-12-26','2026-12-27']),
  scope:z.literal('Government listing and issuer identity only; no claimed ranking, score, accreditation or programme eligibility'),
  notes:z.array(txt(400)),institutions:z.array(rowSchema).min(1).max(19),
}).strict();

export function validateInstitutionIdentityCohort(input) {
  const data=schema.parse(input);
  if(data.retrievedOn>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Kolkata',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date()))
    throw new Error('Future evidence date');
  const ids=new Set(),registeredNames=new Set(),registeredDomains=new Set();
  for(const row of data.institutions) {
    const expected=rowSchema.safeParse(reviewedRows.find(r=>r.sourceId===row.sourceId));
    if(!expected.success||JSON.stringify(expected.data)!==JSON.stringify(row))throw new Error('Unreviewed exact institution identity: '+row.sourceId);
    if(!reviewedCohorts.some(cohort=>cohort.retrievedOn===data.retrievedOn&&cohort.institutions.some(item=>item.sourceId===row.sourceId)))throw new Error('Source retrieval date mismatch: '+row.sourceId);
    if(ids.has(row.sourceId))throw new Error('Duplicate source identity');ids.add(row.sourceId);
    if(!exactGovernmentHosts.has(new URL(row.governmentSource).hostname)||!domainMatch(host(row.locationSource),host(row.website)))throw new Error('Unexpected issuer domain');
    if(sourceNote(row).length>400)throw new Error('Source note exceeds schema limit');
    const matchNames=names(row),matchDomains=domains(row);
    for(const n of matchNames) {if(!n||registeredNames.has(n))throw new Error('Duplicate exact name');registeredNames.add(n);}
    for(const d of matchDomains){if(!d||[...registeredDomains].some(x=>domainMatch(d,x)||domainMatch(x,d)))throw new Error('Duplicate domain');registeredDomains.add(d);}
    if(ranked.some(r=>[r.name,...(Array.isArray(r.aliases)?r.aliases:[])].some(n=>matchNames.has(normal(n)))||[host(r.website),...(Array.isArray(r.legacyDomains)?r.legacyDomains:[])].some(x=>matchDomains.some(d=>domainMatch(x,d)||domainMatch(d,x)))))
      throw new Error('Ranked catalogue identity conflict: '+row.name);
    if([...reviewedRows,...nongovernment].some(r=>r.sourceId!==row.sourceId&&([...names(r)].some(n=>matchNames.has(n))||domains(r).some(x=>matchDomains.some(d=>domainMatch(x,d)||domainMatch(d,x))))))throw new Error('Reviewed cohort conflict: '+row.name);
    const category=['University','Design','Science'].includes(row.category)?null:row.category.toLowerCase();
    if(row.categorySlug!==category)throw new Error('Invalid category mapping');
  }
  return data;
}

const affected=['states','cities','colleges'];
const snapshotCollections=[...affected,'rankings','coursecategories'];
const idString=x=>String(x);
const unique=(list,desc)=>{if(list.length>1)throw new Error('Ambiguous '+desc);return list[0];};

export function planInstitutionIdentities(input,docs) {
  const data=validateInstitutionIdentityCohort(input);
  const now=new Date(0),planned={states:[],cities:[],colleges:[]},skipped=[];
  for(const row of data.institutions) {
    const n=names(row),ds=domains(row),slug=slugify(row.name+' '+row.city);
    const collides=c=>c.slug===slug ||
      [c.name,c.shortName,...(Array.isArray(c.aliases)?c.aliases:[])].some(x=>n.has(normal(x)))||
      ds.some(d=>domainMatch(host(c.contact?.website),d)||domainMatch(d,host(c.contact?.website)))||
      (typeof c.dataSourceNote==='string'&&c.dataSourceNote.includes(marker(row)));
    const existing=docs.colleges.filter(collides);
    if(existing.length||docs.rankings.some(r=>n.has(normal(r.collegeName)))) {
      skipped.push({sourceId:row.sourceId,name:row.name,reason:'Existing exact identity or ranking conflict; preserve without overwrite'});continue;
    }
    const states=[...docs.states,...planned.states];
    const candidates=states.filter(s=>normal(s.name)===normal(row.state)||s.slug===slugify(row.state)||s.code===stateMeta[row.state].code);
    let state=unique(candidates,'state identity: '+row.state);
    if(state&&(state.name!==row.state||state.status!=='active'))throw new Error('State identity needs review: '+row.state);
    if(!state) {
      state={_id:detId('state:'+row.state),name:row.state,slug:slugify(row.state),...stateMeta[row.state],collegeCount:0,displayOrder:0,isFeatured:false,status:'active',createdAt:now,updatedAt:now};
      planned.states.push(state);
    }
    const cities=[...docs.cities,...planned.cities];
    let city=unique(cities.filter(c=>normal(c.name)===normal(row.city)&&idString(c.state)===idString(state._id)),'city identity: '+row.city);
    if(city&&(city.name!==row.city||city.status!=='active'))throw new Error('City identity needs review: '+row.city);
    if(!city){
      let citySlug=slugify(row.city);
      if(cities.some(c=>c.slug===citySlug))citySlug=slugify(row.city+' '+row.state+' territory');
      if(cities.some(c=>c.slug===citySlug))throw new Error('City slug conflict: '+citySlug);
      city={_id:detId('city:'+row.city+':'+row.state),name:row.city,slug:citySlug,state:state._id,stateName:state.name,collegeCount:0,isFeatured:false,displayOrder:0,status:'active',createdAt:now,updatedAt:now};
      planned.cities.push(city);
    }
    const category=row.categorySlug?unique(docs.coursecategories.filter(c=>c.slug===row.categorySlug),'category '+row.categorySlug):undefined;
    if(row.categorySlug&&(!category||category.status!=='active'))throw new Error('No active reviewed category: '+row.categorySlug);
    const college={_id:detId('college:'+row.sourceId),name:row.name,slug,aliases:row.aliases,slugHistory:[],
      description:'Official source-linked institution identity. '+row.locationNote+' Check the institution website for current programme and admission information.',
      gallery:[],state:state._id,stateName:state.name,city:city._id,cityName:city.name,ownership:row.ownership,
      approvals:[],accreditation:[],categories:category?[category._id]:[],courses:[],examsAccepted:[],studyModes:[],
      feeRange:{currency:'INR'},ranking:{},rating:{count:0},placement:{topRecruiters:[]},facilities:[],
      contact:{website:row.website},faqs:[],highlights:[],isFeatured:false,isTrending:false,isVerified:false,isSponsored:false,
      displayOrder:1000,viewCount:0,compareCount:0,savedCount:0,leadCount:0,status:'published',publishedAt:now,isDeleted:false,
      dataSourceNote:sourceNote(row),createdAt:now,updatedAt:now};
    planned.colleges.push(college);
  }
  for(const name of affected){
    const ids=new Set(docs[name].map(x=>String(x._id)));
    for(const row of planned[name]){const id=String(row._id);if(ids.has(id))throw new Error('Deterministic identity collision: '+name);ids.add(id);}
  }
  // Only newly created geography has a count; existing counters are never overwritten.
  for(const state of planned.states)state.collegeCount=planned.colleges.filter(c=>String(c.state)===String(state._id)).length;
  for(const city of planned.cities)city.collegeCount=planned.colleges.filter(c=>String(c.city)===String(city._id)).length;
  return {planned,skipped};
}

const identityFields={
    colleges:['_id','name','shortName','aliases','slug','cityName','stateName','ownership','contact','dataSourceNote','status','isDeleted'],
    states:['_id','name','code','slug','status','region','isUnionTerritory'],
    cities:['_id','name','state','stateName','slug','status'],
    rankings:['_id','collegeName','college','publisher','year','categoryName','rank','score','sourceUrl','status'],
    coursecategories:['_id','name','slug','status'],
};
export function institutionIdentityDigest(data,docs,plan,database){
  const snapshot=Object.fromEntries(snapshotCollections.map(name=>[name,docs[name].map(r=>Object.fromEntries(identityFields[name].filter(k=>r[k]!==undefined).map(k=>[k,r[k]])))]));
  return hash(encode({version:1,database,source:validateInstitutionIdentityCohort(data),snapshot,plan}));
}
async function readSnapshot(db,session){const docs={};for(const n of snapshotCollections)docs[n]=await db.collection(n).find({},{session}).sort({_id:1}).toArray();return docs;}
async function main(){
  const args=process.argv.slice(2),get=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
  if(args.some(a=>!/^--(?:file|database|backup-dir|expect-digest)=/.test(a)&&!['--apply','--validate-only'].includes(a)))throw new Error('Unknown CLI flag');
  const data=validateInstitutionIdentityCohort(get('file')?JSON.parse(readFileSync(get('file'),'utf8').replace(/^\uFEFF/,'')):reviewed);
  const apply=args.includes('--apply');
  if(args.includes('--validate-only')){
    if(apply)throw new Error('Cannot combine validate-only and apply');
    console.log(JSON.stringify({mode:'validate-only',institutions:data.institutions.length,databaseConnected:false,rankingRecords:0}));
    return;
  }
  const database=get('database'),backupDir=get('backup-dir'),expectDigest=get('expect-digest');
  if(!database||!/^[A-Za-z0-9_-]+$/.test(database)||!process.env.MONGODB_URI)throw new Error('Explicit database and temporary MONGODB_URI required');
  if(apply&&(!backupDir||!expectDigest||!/^[a-f0-9]{64}$/.test(expectDigest)))throw new Error('Apply requires preview digest and backup directory outside repo');
  const client=new MongoClient(process.env.MONGODB_URI,{serverSelectionTimeoutMS:20000});
  try{
    await client.connect();
    const db=client.db(database),session=client.startSession();
    try{
      session.startTransaction({readConcern:{level:'snapshot'},writeConcern:{w:'majority'},readPreference:'primary'});
      const docs=await readSnapshot(db,session),plan=planInstitutionIdentities(data,docs),digest=institutionIdentityDigest(data,docs,plan,database);
      const summary={mode:apply?'apply':'dry-run',database,digest,records:Object.fromEntries(affected.map(n=>[n,plan.planned[n].length])),rankings:0,skipped:plan.skipped,profiles:plan.planned.colleges.map(c=>({name:c.name,slug:c.slug,city:c.cityName,state:c.stateName}))};
      if(!apply){await session.abortTransaction();console.log(JSON.stringify(summary,null,2));return;}
      if(digest!==expectDigest)throw new Error('Snapshot or cohort changed; rerun and review preview');
      if(!plan.planned.colleges.length){await session.abortTransaction();console.log(JSON.stringify({...summary,verifiedInserted:false},null,2));return;}
      const backup=backupCollegeSnapshot(backupDir,database,docs,digest),now=new Date();
      for(const name of affected)if(plan.planned[name].length){
        const entries=plan.planned[name].map(r=>({...r,createdAt:now,updatedAt:now,...(r.publishedAt?{publishedAt:now}:{})}));
        const result=await db.collection(name).insertMany(entries,{session,ordered:true});
        if(result.insertedCount!==entries.length)throw new Error('Unexpected insert count: '+name);
      }
      await session.commitTransaction();
      for(const name of affected)if(plan.planned[name].length){
        const count=await db.collection(name).countDocuments({_id:{$in:plan.planned[name].map(r=>r._id)}});
        if(count!==plan.planned[name].length)throw new Error('Postcommit verification mismatch: '+name);
      }
      console.log(JSON.stringify({...summary,verifiedInserted:true,backup},null,2));
    }finally{if(session.inTransaction())await session.abortTransaction();await session.endSession();}
  }finally{await client.close();}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)main().catch(error=>{
  console.error('Official institution identity import did not complete. '+String(error?.message??'Unknown error').replace(/mongodb(?:\+srv)?:\/\/[^\s'"]+/gi,'[redacted database connection]'));process.exitCode=1;
});
