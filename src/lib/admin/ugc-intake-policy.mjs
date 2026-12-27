import {createHash} from 'node:crypto';

// Shared pure policy: no DB, filesystem, UI or mutation operations.
const fold=s=>String(s??'').normalize('NFKC').toLocaleLowerCase('en-IN').trim();
const clean=s=>fold(s).replace(/[’']/g,'').replace(/&/g,' and ').replace(/\bgovt\.?\b/g,'government').replace(/\buniv\.?\b/g,'university').replace(/\binst\.?\b/g,'institute').replace(/[^\p{L}\p{N}]+/gu,'');
const slug=s=>String(s).normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,120);
const host=s=>{try{return new URL(String(s??'')).hostname.toLowerCase().replace(/^www\./,'');}catch{return '';}};
const domainMatch=(a,b)=>Boolean(a&&b&&(a===b||a.endsWith('.'+b)||b.endsWith('.'+a)));
const marker=row=>'UGC registry source '+row.sourceId;
const idHex=key=>createHash('sha256').update('ugc-registry-v1:'+key).digest('hex').slice(0,24);
const nameVariants=(name,city,state)=>{
    if(typeof name!=='string'||!name.trim())return [];
    const stripped=name.replace(/\s*\(autonomous\)\s*$/i,'').trim();
    const atoms=stripped.split(',').map(s=>s.trim());
    const terminal=atoms.at(-1);
    const localityStripped=atoms.length>1&&[fold(city),fold(state)].filter(Boolean).includes(fold(terminal))?atoms.slice(0,-1).join(','):'';
    return [...new Set([name,stripped,localityStripped].map(clean).filter(Boolean))];
};
const seenNames=row=>[row.name,row.shortName,...(Array.isArray(row.aliases)?row.aliases:[])].flatMap(name=>nameVariants(name,row.city??row.cityName,row.state??row.stateName));

export function buildUgcSourcePolicy(prior,safeUgcListedWebsite){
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
function sourcePostalCity(row){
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
function preparedUgcCandidates(rows){
  const nameCounts=new Map(),hostCounts=new Map();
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
return {sourcePostalCity,preparedUgcCandidates};
}

const unique=list=>list.length===1?list[0]:null;
const idsEqual=(a,b)=>String(a)===String(b);
export function buildUgcCollisionIndex(docs){
  const existingNames=new Set(docs.colleges.flatMap(seenNames));
  const rankingNames=new Set(docs.rankings.map(r=>clean(r.collegeName)).filter(Boolean));
  const existingSlugs=new Set(docs.colleges.map(r=>r.slug));
  const existingDomains=docs.colleges.map(r=>host(r.contact?.website)).filter(Boolean);
  const existingIds=new Set(docs.colleges.map(r=>String(r._id)));
  return {existingNames,rankingNames,existingSlugs,existingDomains,existingIds};
}
export function checkUgcCandidate(candidate,docs,index){
 const {existingNames,rankingNames,existingSlugs,existingDomains,existingIds}=index;
    const {row,city,website}=candidate;
    const nameKeys=nameVariants(row.name,city.city,row.state),domain=host(website),collegeSlug=slug(row.name+' '+city.city);
    let reason;
    if(!collegeSlug||existingSlugs.has(collegeSlug)||nameKeys.some(key=>existingNames.has(key)||rankingNames.has(key))||existingDomains.some(h=>domainMatch(domain,h))||docs.colleges.some(c=>typeof c.dataSourceNote==='string'&&c.dataSourceNote.includes(marker(row)+';')))reason='protected_existing_identity_or_ranking';
    const sourceState=docs.states.filter(s=>fold(s.name)===fold(city.state));
    const state=unique(sourceState);
    if(!reason&&(!state||state.status!=='active'||state.name!==city.state))reason='missing_ambiguous_or_inactive_state';
    const place=state?unique(docs.cities.filter(c=>fold(c.name)===fold(city.city)&&idsEqual(c.state,state._id))):null;
    if(!reason&&(!place||place.status!=='active'||place.name!==city.city||place.stateName!==state.name))reason='missing_ambiguous_or_inactive_city';
    const id=idHex(row.sourceId);
    if(!reason&&existingIds.has(String(id)))reason='deterministic_id_collision';
    return {reason, state,place,collegeSlug,id,nameKeys,domain};
}
export function advanceUgcCollisionIndex(index,result){
 const {existingNames,existingSlugs,existingIds,existingDomains}=index;
 const {nameKeys,collegeSlug,id,domain}=result;
 nameKeys.forEach(key=>existingNames.add(key));existingSlugs.add(collegeSlug);existingIds.add(String(id));if(domain)existingDomains.push(domain);
}
export function ugcCandidateSourceNote(row,manifest){
    const sourceUrl=row.kind==='college'?manifest.sources.collegeTable:manifest.sources.universityTableEndpoint;
    const note=marker(row)+'; retrieved '+manifest.retrievedOn+'. '+sourceUrl+'; table designation '+row.status+'. Postal city from exact address city/PIN. Identity only; current programme approval/admissions unverified.';
    if(note.length>400)throw new Error('Source note exceeds schema limit');
    return {sourceUrl,note};
}
