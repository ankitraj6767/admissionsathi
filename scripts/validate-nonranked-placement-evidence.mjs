import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const dir='data/verified/';
const file='nonranked-placement-evidence-2.json';
const raw=fs.readFileSync(dir+file);
const data=JSON.parse(raw);
const identities=new Map();
for(const f of fs.readdirSync(dir).filter(f=>/^official-.*institution-identities.*\.json$/.test(f))){
    for(const r of JSON.parse(fs.readFileSync(dir+f)).institutions){assert(!identities.has(r.sourceId));identities.set(r.sourceId,r);}
}
const other=new Set();
for(const f of fs.readdirSync(dir).filter(f=>f.includes('placement')&&f.endsWith('.json')&&f!==file)){
    const d=JSON.parse(fs.readFileSync(dir+f));
    for(const r of (d.rows??d.institutions??[]))if(r.sourceId)other.add(r.sourceId);
}
const seen=new Set(),submissionIds=new Set();
const host=u=>u.hostname.replace(/^www\./,'');
let count=0,withheld=0,zero=0;
for(const r of data.rows){
    const id=identities.get(r.sourceId);
    assert(id&&!seen.has(r.sourceId)&&!other.has(r.sourceId)&&!submissionIds.has(r.submissionInstituteId));
    seen.add(r.sourceId);submissionIds.add(r.submissionInstituteId);
    assert.equal(r.institutionName,id.name);assert.equal(r.city,id.city);assert.equal(r.state,id.state);
    assert.equal(r.ownership,id.ownership);assert.equal(r.officialWebsite,id.website);
    assert.equal(r.sourceNote,`Official institution identity (${id.sourceId}): ${id.governmentSource}. Campus: ${id.locationSource}. Rank and other metrics not verified.`);
    const u=new URL(r.sourceUrl),site=new URL(id.website);
    assert.equal(u.protocol,'https:');assert(!u.username&&!u.password&&!u.port&&!u.search&&/^#page=[1-9]\d{0,3}$/.test(u.hash)&&u.pathname.toLowerCase().endsWith('.pdf'));
    assert(host(u)===host(site)||host(u).endsWith('.'+host(site)));
    assert.match(r.submissionInstituteId,/^IR-[EO]-U-\d{4}$/);
    assert.equal(r.submissionInstituteId[3],r.sourceCategory==='Engineering'?'E':'O');
    const groups=new Set();
    for(const c of r.cohorts){
        count++;
        assert(!groups.has(c.programmeGroup));groups.add(c.programmeGroup);
        assert.equal(c.graduationAcademicYear,`${r.submissionEdition-2}-${String(r.submissionEdition-1).slice(-2)}`);
        assert([c.graduatingInMinimumTime,c.placed,c.selectedForHigherStudies].every(n=>Number.isSafeInteger(n)&&n>=0));
        assert(c.graduatingInMinimumTime>0&&c.placed+c.selectedForHigherStudies<=c.graduatingInMinimumTime);
        if(c.placed===0){assert.equal(c.medianStatus,'not-applicable-zero-placed');assert.equal(c.medianSourceAmountInr,null);zero++;}
        else if(c.medianStatus==='withheld-scope-not-stated'){assert.equal(c.medianSourceAmountInr,null);withheld++;}
        else{assert.equal(c.medianStatus,'reported-period-not-stated');assert(Number.isSafeInteger(c.medianSourceAmountInr)&&c.medianSourceAmountInr>0);}
    }
}
assert.equal(seen.size,22);assert.equal(count,54);
console.log(`PASS ${seen.size} exact identities disjoint ${other.size} prior placement ids; ${count} cohorts, ${withheld} median scope withheld, ${zero} zero placed; SHA-256 ${createHash('sha256').update(raw).digest('hex')}`);
