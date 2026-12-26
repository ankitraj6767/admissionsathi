import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const root=path.join(import.meta.dirname,'../data/verified');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const files=fs.readdirSync(root);
const file='nonranked-campus-media-2.json',data=read(file);
const catalogue=new Map(files.filter(f=>/^official-(?:nongovernment-)?institution-identities-\d+\.json$/.test(f)).flatMap(f=>read(f).institutions.map(r=>[r.sourceId,r])));
const prior=new Set(files.filter(f=>f!==file&&/media.*\.json$/.test(f)).flatMap(f=>{
    const d=read(f);return (d.institutions||d.rows||[]).map(r=>r.sourceId);
}));
assert(files.includes('nonranked-campus-media-1.json'));
const ids=new Set(),kinds={};
assert.equal(data.reviewedOn,'2026-12-27');assert.equal(data.rows.length,22);
for(const r of data.rows){
    assert(!prior.has(r.sourceId)&&!ids.has(r.sourceId));ids.add(r.sourceId);
    const i=catalogue.get(r.sourceId);assert(i);
    assert.deepEqual([r.institutionName,r.city,r.state,r.ownership,r.officialWebsite,r.governmentSource,r.locationSource],[i.name,i.city,i.state,i.ownership,i.website,i.governmentSource,i.locationSource]);
    assert(r.title.trim()&&r.sourceScope.trim());
    const u=new URL(r.sourceUrl),host=x=>x.hostname.replace(/^www\./,''),base=host(new URL(r.officialWebsite));
    assert.equal(u.protocol,'https:');assert(!u.search&&!u.username&&!u.password&&!u.port);
    assert(host(u)===base||host(u).endsWith('.'+base));
    if(r.kind==='photo-document')assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d*$/.test(u.hash));
    else assert(['photo-gallery','campus-tour-page'].includes(r.kind)&&!u.hash&&!/\.(pdf|jpe?g|png|gif|webp|svg|mp4|webm|mp3|wav)$/i.test(u.pathname));
    assert.deepEqual(Object.keys(r).sort(),['city','governmentSource','institutionName','kind','locationSource','officialWebsite','ownership','sourceId','sourceScope','sourceUrl','state','title']);
    kinds[r.kind]=(kinds[r.kind]||0)+1;
}
assert.deepEqual(kinds,{'photo-document':19,'campus-tour-page':2,'photo-gallery':1});
const digest=crypto.createHash('sha256').update(fs.readFileSync(path.join(root,file))).digest('hex');
assert.equal(digest,'49b159c202f22add1188f174cb73a9fc9d0ea4dd141786d502a371d0b15acdc9');
console.log(JSON.stringify({institutions:ids.size,priorMediaIds:prior.size,identityCandidates:catalogue.size,kinds,digest}));
