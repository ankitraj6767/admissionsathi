import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const dir='data/verified/',file='nonranked-admission-handbook-references-1.json';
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
    if(/^official-.*institution-identities.*\.json$/.test(f))for(const r of d.institutions){assert(!identities.has(r.sourceId));identities.set(r.sourceId,r);}
    if(/^rank-neutral-admission-notices-|^nongovernment-admission-notices-/.test(f))for(const r of d.rows??d.institutions??d.notices??[])priorIds.add(r.sourceId);
    collect(d);
}
const seen=new Set(),urls=new Set(),host=u=>u.hostname.replace(/^www\./,'');
for(const r of data.rows){
    const i=identities.get(r.sourceId);
    assert(i&&!seen.has(r.sourceId)&&!priorIds.has(r.sourceId));seen.add(r.sourceId);
    assert.equal(r.institutionName,i.name);assert.equal(r.city,i.city);assert.equal(r.state,i.state);assert.equal(r.ownership,i.ownership);assert.equal(r.officialWebsite,i.website);
    assert.equal(r.sourceNote,`Official institution identity (${i.sourceId}): ${i.governmentSource}. Campus: ${i.locationSource}. Rank and other metrics not verified.`);
    const u=new URL(r.sourceUrl),w=new URL(i.website);
    assert.equal(u.protocol,'https:');assert(!u.username&&!u.password&&!u.port&&host(u)===host(w));
    assert(!urls.has(normalize(r.sourceUrl))&&!priorUrls.has(normalize(r.sourceUrl)),r.sourceUrl);urls.add(normalize(r.sourceUrl));
    if(u.hash)assert(/^#page=[1-9]\d{0,3}$/.test(u.hash)&&u.pathname.toLowerCase().endsWith('.pdf'));
    if(u.search)assert((r.sourceId==='issuer-nit-andhra-pradesh'&&u.pathname==='/main/btech.php'&&u.search==='?search=2026')||(r.sourceId==='issuer-shaheed-mahendra-karma-vishwavidyalaya'&&u.pathname==='/en/page/admission-details.aspx'&&u.search==='?tag=MzI%3D'));
    assert(r.summary&&r.limitation&&r.programmeScope);
}
assert.equal(seen.size,12);
console.log(`PASS ${seen.size} distinct identity profiles, disjoint ${priorIds.size} nonranked notice ids and ${priorUrls.size} prior source URLs; SHA-256 ${createHash('sha256').update(raw).digest('hex')}`);
