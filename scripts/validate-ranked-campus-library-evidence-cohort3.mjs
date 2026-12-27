import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const dir='data/verified/',file='ranked-campus-library-evidence-3.json';
const raw=fs.readFileSync(dir+file),data=JSON.parse(raw);
const all=fs.readdirSync(dir).filter(f=>f.endsWith('.json')&&f!==file);
const identities=new Map(),priorIds=new Set(),priorUrls=new Set();
const normalize=u=>u.replace(/^https:\/\/(?:www\.)?/,'').split('#')[0].replace(/\/$/,'');
function collect(v){
    if(typeof v==='string'&&/^https:\/\//.test(v))priorUrls.add(normalize(v));
    else if(Array.isArray(v))for(const x of v)collect(x);
    else if(v&&typeof v==='object')for(const x of Object.values(v))collect(x);
}
for(const f of all){
    const d=JSON.parse(fs.readFileSync(dir+f));
    if(/^nirf-2025-cohort(?:-[2-5])?\.json$/.test(f))for(const r of d.institutions){assert(!identities.has(r.sourceId));identities.set(r.sourceId,r);}
    if(/^campus-facilities-evidence\.json$|^ranked-campus-services-2\.json$/.test(f))for(const r of d.rows??d.institutions??[])priorIds.add(r.sourceId);
    collect(d);
}
const seen=new Set(),urls=new Set(),host=u=>u.hostname.replace(/^www\./,'');
for(const r of data.rows){
    const i=identities.get(r.sourceId);
    assert(i&&!seen.has(r.sourceId)&&!priorIds.has(r.sourceId));seen.add(r.sourceId);
    assert.equal(r.institutionName,i.name);assert.equal(r.city,i.city);assert.equal(r.state,i.state);assert.equal(r.ownership,i.ownership);assert.equal(r.officialWebsite,i.website);assert.equal(r.rankingSource,i.rankingSource);
    const u=new URL(r.sourceUrl),w=new URL(i.website);
    assert.equal(u.protocol,'https:');assert(!u.username&&!u.password&&!u.port&&(host(u)===host(w)||host(u).endsWith('.'+host(w))||(r.sourceId==='IR-E-I-1074'&&host(w)==='home.iitd.ac.in'&&host(u)==='library.iitd.ac.in')));
    assert(!urls.has(normalize(r.sourceUrl))&&!priorUrls.has(normalize(r.sourceUrl)),r.sourceUrl);urls.add(normalize(r.sourceUrl));
    if(u.hash)assert(/^#page=[1-9]\d{0,3}$/.test(u.hash)&&u.pathname.toLowerCase().endsWith('.pdf'));
    if(u.search)assert((r.sourceId==='IR-D-N-15'&&u.pathname==='/index.php'&&u.search==='?Itemid=623&id=6667&lang=hi&option=com_content&view=article')||(r.sourceId==='IR-D-U-0079'&&u.pathname==='/PGIMER_PORTAL/PGIMERPORTAL/GlobalPages/JSP/Page_Data.jsp'&&u.search==='?dep_id=5760'));
    assert(r.reviewNote&&r.campusScope&&r.sourceKind&&r.sourceCheck==='official-indexed');
}
assert.equal(seen.size,18);
console.log(`PASS ${seen.size} distinct ranked identity profiles, disjoint ${priorIds.size} previous ranked facility IDs and ${priorUrls.size} prior URLs; SHA-256 ${createHash('sha256').update(raw).digest('hex')}`);
