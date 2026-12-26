import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const root=path.join(import.meta.dirname,'../data/verified');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const files=fs.readdirSync(root);
const file='nonranked-campus-library-gap-5.json';
const data=read(file);
const catalogue=new Map(files.filter(f=>/^official-(?:nongovernment-)?institution-identities-\d+\.json$/.test(f)).flatMap(f=>read(f).institutions.map(r=>[r.sourceId,r])));
const prior=new Set(files.filter(f=>/facilit.*\.json$/.test(f)||/^ranked-campus-services.*\.json$/.test(f)).flatMap(f=>{
    const d=read(f);return (d.institutions||d.rows||[]).map(r=>r.sourceId);
}));
const ids=new Set();
let pdfs=0,webpages=0;
const ownership={};
assert.equal(data.institutions.length,25);assert.equal(data.reviewedOn,'2026-12-27');
for(const r of data.institutions){
    assert(!prior.has(r.sourceId));assert(!ids.has(r.sourceId));ids.add(r.sourceId);
    const i=catalogue.get(r.sourceId);assert(i);
    assert.deepEqual([r.institutionName,r.city,r.state,r.ownership,r.officialWebsite,r.governmentSource,r.locationSource],[i.name,i.city,i.state,i.ownership,i.website,i.governmentSource,i.locationSource]);
    assert(r.campusScope.trim());assert.equal(r.items.length,1);ownership[r.ownership]=(ownership[r.ownership]||0)+1;
    for(const item of r.items){
        assert.equal(item.kind,'library');assert.equal(item.reviewedOn,data.reviewedOn);assert(item.title.trim()&&item.detail.trim());
        const u=new URL(item.sourceUrl),domain=x=>x.hostname.replace(/^www\./,''),base=domain(new URL(r.officialWebsite));
        assert.equal(u.protocol,'https:');assert(!u.username&&!u.password&&!u.port);
        assert(domain(u)===base||domain(u).endsWith('.'+base));
        assert(!u.search||item.sourceUrl==='https://www.aiimsdeoghar.edu.in/departments/details/53?q=Central+Library&root=departments');
        if(u.hash)assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d*$/.test(u.hash));
        if(/\.pdf$/i.test(u.pathname))pdfs++;else webpages++;
    }
}
const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
assert.equal(digest,'fc7a06bf49aac45e9a6c96d9b6a5a9fa73a607ae92f0b7da896fe06a6bc908a7');
assert.equal(pdfs,3);assert.equal(webpages,22);
console.log(JSON.stringify({institutions:ids.size,identityCandidates:catalogue.size,priorFacilityIds:prior.size,ownership,pdfs,webpages,digest}));
