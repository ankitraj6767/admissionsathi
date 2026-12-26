import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const root=path.join(import.meta.dirname,'../data/verified');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const files=fs.readdirSync(root);
const file='ranked-placement-gap-evidence-7.json';
const data=read(file);
const allRanked=new Map(files.filter(f=>/^nirf-2025-cohort(?:-[2345])?\.json$/.test(f)).flatMap(f=>read(f).institutions.map(r=>[r.sourceId,r])));
const prior=new Set(files.filter(f=>/placement-evidence.*\.json$/.test(f)&&f!==file).flatMap(f=>{
    const d=read(f);return (d.institutions||d.rows||[]).map(r=>r.sourceId);
}));
const ids=new Set();
const statuses={};
const editions={};
assert.equal(data.rows.length,17);
for(const r of data.rows){
    assert(!prior.has(r.sourceId));assert(!ids.has(r.sourceId));ids.add(r.sourceId);
    const i=allRanked.get(r.sourceId);assert(i);
    assert.deepEqual([r.institutionName,r.city,r.state,r.ownership,r.officialWebsite,r.rankingSource],[i.name,i.city,i.state,i.ownership,i.website,i.rankingSource]);
    const u=new URL(r.sourceUrl),host=x=>x.hostname.replace(/^www\./,'');
    assert.equal(u.protocol,'https:');assert(!u.username&&!u.password&&!u.port&&!u.search);assert(/\.pdf$/i.test(u.pathname));assert(/^#page=[1-9]\d*$/.test(u.hash));
    assert([2024,2025].includes(r.submissionEdition));
    if(r.submissionEdition===2024)assert(host(u)==='nirfindia.org'&&u.pathname.startsWith('/nirfpdfcdn/2024/pdf/')&&u.pathname.endsWith('/'+r.sourceId+'.pdf'));
    else assert.equal(host(u),host(new URL(r.officialWebsite)));
    const groups=new Set();editions[r.submissionEdition]=(editions[r.submissionEdition]||0)+1;
    for(const c of r.cohorts){
        assert(!groups.has(c.programmeGroup));groups.add(c.programmeGroup);
        assert.equal(c.graduationAcademicYear,r.submissionEdition===2024?'2022-23':'2023-24');
        assert(c.sourceLocator.includes(c.programmeGroup)&&c.sourceLocator.includes(c.graduationAcademicYear));
        for(const n of [c.graduatingInMinimumTime,c.placed,c.selectedForHigherStudies])assert(Number.isSafeInteger(n)&&n>=0);
        assert(c.graduatingInMinimumTime>0&&c.placed+c.selectedForHigherStudies<=c.graduatingInMinimumTime);
        if(c.medianStatus==='withheld-source-discrepancy')assert.equal(c.medianSourceAmountInr,null);
        else{
            assert.equal(c.medianStatus,r.submissionEdition===2024?'reported-annual':'reported-period-not-stated');
            assert(Number.isSafeInteger(c.medianSourceAmountInr)&&c.medianSourceAmountInr>0&&c.placed>0);
        }
        statuses[c.medianStatus]=(statuses[c.medianStatus]||0)+1;
    }
}
assert.deepEqual([...allRanked.keys()].filter(id=>!prior.has(id)).sort(),[...ids].sort());
const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
assert.equal(digest,'95d582cba45012435fe6eac81da61253bc91cbbfd6ab53864291a78c48f08b55');
console.log(JSON.stringify({institutions:ids.size,rankedIdentities:allRanked.size,priorIdentityIds:prior.size,editions,cohorts:data.rows.flatMap(r=>r.cohorts).length,medianStatuses:statuses,digest}));
