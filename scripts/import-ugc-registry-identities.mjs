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
const { UGC_REGISTRY_SOURCE, getUgcRegistrySourceRows, safeUgcListedWebsite } = ugcRegistryModule.default ?? ugcRegistryModule;

const hash = value=>createHash('sha256').update(value).digest('hex');
const encode=value=>BSON.EJSON.stringify(value,{relaxed:false});
const read=file=>JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8').replace(/^\uFEFF/,''));
const knownFiles=['nirf-2025-cohort.json',...Array.from({length:4},(_,i)=>'nirf-2025-cohort-'+(i+2)+'.json'),...Array.from({length:6},(_,i)=>'official-institution-identities-'+(i+1)+'.json'),'official-nongovernment-institution-identities-1.json'];
const prior=knownFiles.flatMap(file=>read(file).institutions.map(r=>({...r,evidenceFile:file})));
const fold=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('en-IN').trim();
const clean=s=>fold(s).replace(/[’']/g,'').replace(/&/g,' and ').replace(/\bgovt\.?\b/g,'government').replace(/\buniv\.?\b/g,'university').replace(/\binst\.?\b/g,'institute').replace(/[^\p{L}\p{N}]+/gu,'');
const slug=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120);
const host=s=>{try{return new URL(String(s??'')).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
const domainMatch=(a,b)=>Boolean(a&&b&&(a===b||a.endsWith('.'+b)||b.endsWith('.'+a)));
const marker=row=>'UGC registry source '+row.sourceId;
const did=key=>new ObjectId(hash('ugc-registry-v1:'+key).slice(0,24));
const nameVariants=(name,city,state)=>{
    if(typeof name!=='string'||!name.trim())return [];
    const stripped=name.replace(/\s*\(autonomous\)\s*$/i,'').trim();
    const atoms=stripped.split(',').map(s=>s.trim());
    const terminal=atoms.at(-1);
    const localityStripped=atoms.length>1&&[fold(city),fold(state)].filter(Boolean).includes(fold(terminal))?atoms.slice(0,-1).join(','):'';
    return [...new Set([name,stripped,localityStripped].map(clean).filter(Boolean))];
};
const seenNames=row=>[row.name,row.shortName,...(Array.isArray(row.aliases)?row.aliases:[])].flatMap(name=>nameVariants(name,row.city??row.cityName,row.state??row.stateName));
const priorNames=new Set(prior.flatMap(seenNames));
const priorDomains=prior.flatMap(r=>[host(r.website),...(r.legacyDomains??[])]).filter(Boolean);
const byState=new Map();
for(const item of prior){
  if(!item.state||!item.city||!item.sourceId)continue;
  const state=byState.get(fold(item.state))??new Map();
  if(!state.has(fold(item.city)))state.set(fold(item.city),{city:item.city,state:item.state,cityEvidenceSource:item.sourceId,cityEvidenceFile:item.evidenceFile});
  byState.set(fold(item.state),state);
}
function ownership(row){
  if(row.kind==='university')return ({Central:'Government',State:'Government',Private:'Private','Deemed to be Universities':'Deemed'})[row.universityType]??null;
  if(fold(row.management)==='government')return 'Government';
  if(fold(row.management).replace('-',' ')==='non government'&&fold(row.aid)==='unaided')return 'Private';
  // No unsupported Government-Aided mapping from a generic aid label.
  return null;
}
export function sourcePostalCity(row){
  const known=byState.get(fold(row.state));
  if(!known)return null;
  const atoms=row.address.split(/[,;\r\n]+/).map(a=>a.trim()).filter(Boolean);
  const hits=[];
  for(let i=0;i<atoms.length;i++){
    const atom=atoms[i];
    // A standalone city label followed by a six-digit postal code; no district,
    // road name, ambiguous abbreviation, university affiliate or name inference.
    const match=/^(.*?)\s*[-–]?\s*(\d{3}\s?\d{3})$/.exec(atom);
    if(match&&known.has(fold(match[1]))){hits.push({...known.get(fold(match[1])),addressAtom:atom,pin:match[2].replace(/\s/g,''),basis:'explicit address city and PIN'});continue;}
    // The university table has its own PIN column. Accept exact *terminal*
    // city atom only when that separate field is a standard source PIN.
    if(row.kind==='university'&&/^\d{6}$/.test(row.pincode)&&known.has(fold(atom))&&(i===atoms.length-1||i===atoms.length-2&&fold(atoms.at(-1))===fold(row.state))){
      hits.push({...known.get(fold(atom)),addressAtom:atom,pin:row.pincode,basis:'terminal address city and separate source PIN'});
    }
  }
  if(hits.length!==1)return null;
  // A second explicit known city atom makes the mailing locality ambiguous.
  if(atoms.some(atom=>known.has(fold(atom))&&fold(atom)!==fold(hits[0].city)))return null;
  if(row.kind==='university'&&/^\d{6}$/.test(row.pincode)&&row.pincode!==hits[0].pin)return null;
  return hits[0];
}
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
export function preparedUgcCandidates(){
  const rows=validateUgcRegistrySnapshot(),nameCounts=new Map(),hostCounts=new Map();
  for(const row of rows){
    const n=clean(row.name)+'|'+fold(row.state);nameCounts.set(n,(nameCounts.get(n)??0)+1);
    const h=row.kind==='university'?host(safeUgcListedWebsite(row.websiteListed)):'';if(h)hostCounts.set(h,(hostCounts.get(h)??0)+1);
  }
  const candidates=[],sourceOnly=[];
  for(const row of rows){
    const city=sourcePostalCity(row),own=ownership(row);
    const website=row.kind==='university'?safeUgcListedWebsite(row.websiteListed):null;
    const h=host(website),nameKey=clean(row.name), nameKeys=nameVariants(row.name,city?.city,row.state);
    let reason;
    if(!nameKey||nameCounts.get(nameKey+'|'+fold(row.state))!==1)reason='ambiguous_name_within_state';
    else if(!own)reason='ownership_not_explicitly_mappable';
    else if(!city)reason='postal_city_or_PIN_needs_evidence';
    else if(h&&hostCounts.get(h)!==1)reason='shared_website_identity_needs_review';
    else if(nameKeys.some(key=>priorNames.has(key))||h&&priorDomains.some(d=>domainMatch(h,d)))reason='prior_reviewed_identity_collision';
    if(reason)sourceOnly.push({sourceId:row.sourceId,reason});
    else candidates.push({row,city,ownership:own,website});
  }
  // A name repeated across states may represent an umbrella university, a
  // renamed entity, or genuinely distinct colleges. Do not auto-create them.
  const counts=new Map();
  for(const c of candidates)for(const key of nameVariants(c.row.name,c.city.city,c.row.state))counts.set(key,(counts.get(key)??0)+1);
  const distinct=candidates.filter(c=>{if(nameVariants(c.row.name,c.city.city,c.row.state).every(key=>counts.get(key)===1))return true;sourceOnly.push({sourceId:c.row.sourceId,reason:'name_repeated_or_alias_overlap'});return false;});
  return {candidates:distinct,sourceOnly};
}
const affected=['colleges'];
const snapshotNames=['colleges','states','cities','rankings'];
const unique=(list)=>list.length===1?list[0]:null;
const idsEqual=(a,b)=>String(a)===String(b);
const summaryReason=rows=>Object.fromEntries([...new Set(rows.map(r=>r.reason))].sort().map(reason=>[reason,rows.filter(r=>r.reason===reason).length]));
export function planUgcCanonicalIdentities(docs,limit=50){
  if(!Number.isSafeInteger(limit)||limit<1||limit>100)throw new Error('Batch limit must be 1–100');
  for(const key of snapshotNames)if(!Array.isArray(docs[key]))throw new Error('Incomplete snapshot');
  const {candidates,sourceOnly}=preparedUgcCandidates(),skipped=[],eligible=[],now=new Date(0);
  const existingNames=new Set(docs.colleges.flatMap(seenNames));
  const rankingNames=new Set(docs.rankings.map(r=>clean(r.collegeName)).filter(Boolean));
  const existingSlugs=new Set(docs.colleges.map(r=>r.slug));
  const existingDomains=docs.colleges.map(r=>host(r.contact?.website)).filter(Boolean);
  const existingIds=new Set(docs.colleges.map(r=>String(r._id)));
  for(const candidate of candidates){
    const {row,city,ownership,website}=candidate;
    const nameKeys=nameVariants(row.name,city.city,row.state),domain=host(website),collegeSlug=slug(row.name+' '+city.city);
    let reason;
    if(!collegeSlug||existingSlugs.has(collegeSlug)||nameKeys.some(key=>existingNames.has(key)||rankingNames.has(key))||existingDomains.some(h=>domainMatch(domain,h))||docs.colleges.some(c=>typeof c.dataSourceNote==='string'&&c.dataSourceNote.includes(marker(row)+';')))reason='protected_existing_identity_or_ranking';
    const sourceState=docs.states.filter(s=>fold(s.name)===fold(city.state));
    const state=unique(sourceState);
    if(!reason&&(!state||state.status!=='active'||state.name!==city.state))reason='missing_ambiguous_or_inactive_state';
    const place=state?unique(docs.cities.filter(c=>fold(c.name)===fold(city.city)&&idsEqual(c.state,state._id))):null;
    if(!reason&&(!place||place.status!=='active'||place.name!==city.city||place.stateName!==state.name))reason='missing_ambiguous_or_inactive_city';
    const id=did(row.sourceId);
    if(!reason&&existingIds.has(String(id)))reason='deterministic_id_collision';
    if(reason){skipped.push({sourceId:row.sourceId,name:row.name,reason});continue;}
    const sourceUrl=row.kind==='college'?UGC_REGISTRY_SOURCE.sources.collegeTable:UGC_REGISTRY_SOURCE.sources.universityTableEndpoint;
    const note=marker(row)+'; retrieved '+UGC_REGISTRY_SOURCE.retrievedOn+'. '+sourceUrl+'; table designation '+row.status+'. Postal city from exact address city/PIN. Identity only; current programme approval/admissions unverified.';
    if(note.length>400)throw new Error('Source note exceeds schema limit');
    const year=row.kind==='college'&&/^\d{4}$/.test(row.established)&&Number(row.established)>=1800&&Number(row.established)<=2026?Number(row.established):undefined;
    const profile={_id:id,name:row.name,slug:collegeSlug,aliases:[],slugHistory:[],description:'Identity listed in the UGC public registry on '+UGC_REGISTRY_SOURCE.retrievedOn+'. Address, ownership and statutory table listing are as recorded; independently verify any current programme or admission claim.',
      gallery:[],state:state._id,stateName:state.name,city:place._id,cityName:place.name,address:row.address,pincode:city.pin,ownership,
      ...(year?{establishedYear:year}:{}),...(row.kind==='college'?{affiliatedTo:row.affiliation}:{universityType:row.universityType}),
      approvals:[],accreditation:[],categories:[],courses:[],examsAccepted:[],studyModes:[],
      feeRange:{currency:'INR'},ranking:{},rating:{count:0},placement:{topRecruiters:[]},facilities:[],contact:website?{website}:{},
      faqs:[],highlights:[],isFeatured:false,isTrending:false,isVerified:false,isSponsored:false,displayOrder:1000,viewCount:0,compareCount:0,savedCount:0,leadCount:0,
      status:'in_review',isDeleted:false,dataSourceNote:note,createdAt:now,updatedAt:now};
    const match={sourceId:row.sourceId,sourceRow:row.sourceRow,sourceUrl,name:row.name,city:city.city,state:city.state,addressAtom:city.addressAtom,cityEvidenceFile:city.cityEvidenceFile,cityEvidenceSource:city.cityEvidenceSource,ownership,website,profile};
    eligible.push(match);nameKeys.forEach(key=>existingNames.add(key));existingSlugs.add(collegeSlug);existingIds.add(String(id));if(domain)existingDomains.push(domain);
  }
  return {sourceRows:sourceOnly.length+candidates.length,sourceOnly:summaryReason(sourceOnly),sourceCandidateCount:candidates.length,eligibleCount:eligible.length,skipped:summaryReason(skipped),skippedDetails:skipped,selected:eligible.slice(0,limit),limit};
}
const projectionFields={colleges:['_id','name','shortName','aliases','slug','stateName','cityName','contact','dataSourceNote','status','isDeleted'],states:['_id','name','slug','code','status'],cities:['_id','name','slug','state','stateName','status'],rankings:['_id','college','collegeName','status']};
export function ugcRegistryDigest(plan,docs,database){
  const selectedSnapshot=Object.fromEntries(snapshotNames.map(n=>[n,docs[n].map(r=>Object.fromEntries(projectionFields[n].filter(k=>r[k]!==undefined).map(k=>[k,r[k]])))]));
  return hash(encode({version:1,database,source:UGC_REGISTRY_SOURCE,plan,snapshot:selectedSnapshot}));
}
async function readSnapshot(db,session){const docs={};for(const n of snapshotNames)docs[n]=await db.collection(n).find({},{session}).sort({_id:1}).toArray();return docs;}
async function main(){
  const args=process.argv.slice(2),get=k=>args.find(a=>a.startsWith('--'+k+'='))?.slice(k.length+3);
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
