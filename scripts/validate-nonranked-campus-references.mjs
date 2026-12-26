import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
const root=path.join(import.meta.dirname,'../data/verified');
const read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const files=fs.readdirSync(root);
const facilityFile='nonranked-campus-facilities-gap-6.json',mediaFile='nonranked-campus-media-1.json';
const facilities=read(facilityFile),media=read(mediaFile);
const catalogue=new Map(files.filter(f=>/^official-(?:nongovernment-)?institution-identities-\d+\.json$/.test(f)).flatMap(f=>read(f).institutions.map(r=>[r.sourceId,r])));
const oldFacilities=new Set(files.filter(f=>f!==facilityFile&&(/facilit.*\.json$/.test(f)||/^ranked-campus-services.*\.json$/.test(f)||f==='nonranked-campus-library-gap-5.json')).flatMap(f=>{
    const d=read(f);return (d.institutions||d.rows||[]).map(r=>r.sourceId);
}));
const oldMedia=new Set(files.filter(f=>f!==mediaFile&&/media.*\.json$/.test(f)).flatMap(f=>{
    const d=read(f);return (d.institutions||d.rows||[]).map(r=>r.sourceId);
}));
const external={
    'issuer-aiims-rajkot':'https://www.pib.gov.in/PressReleasePage.aspx?PRID=2044135&lang=2&reg=3',
    'issuer-private-assam-kaziranga-university':'https://kzu.ac.in/library',
};
function identity(r,ids,prior){
    assert(!prior.has(r.sourceId)&&!ids.has(r.sourceId));ids.add(r.sourceId);
    const i=catalogue.get(r.sourceId);assert(i);
    assert.deepEqual([r.institutionName,r.city,r.state,r.ownership,r.officialWebsite,r.governmentSource,r.locationSource],[i.name,i.city,i.state,i.ownership,i.website,i.governmentSource,i.locationSource]);
}
function url(r,raw,isFacility=false){
    const u=new URL(raw),host=x=>x.hostname.replace(/^www\./,''),base=host(new URL(r.officialWebsite));
    assert.equal(u.protocol,'https:');assert(!u.username&&!u.password&&!u.port);
    if(isFacility&&external[r.sourceId]===raw)return u;
    assert(host(u)===base||host(u).endsWith('.'+base));assert(!u.search);
    if(u.hash)assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d*$/.test(u.hash));
    return u;
}
const idsF=new Set(),idsM=new Set(),mediaKinds={},facilityKinds={};
for(const r of facilities.institutions){
    identity(r,idsF,oldFacilities);assert(r.campusScope.trim());assert.equal(r.items.length,1);
    const i=r.items[0];assert(['library','learning','support','residence'].includes(i.kind));assert(i.title.trim()&&i.detail.trim());assert.equal(i.reviewedOn,facilities.reviewedOn);
    url(r,i.sourceUrl,true);facilityKinds[i.kind]=(facilityKinds[i.kind]||0)+1;
}
assert.equal(idsF.size,7);
assert.deepEqual([...catalogue.keys()].filter(id=>!oldFacilities.has(id)).sort(),[...idsF].sort());
for(const r of media.rows){
    identity(r,idsM,oldMedia);assert(r.title.trim()&&r.sourceScope.trim());
    const u=url(r,r.sourceUrl);
    if(r.kind==='photo-document')assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d*$/.test(u.hash));
    else assert(['photo-gallery','campus-tour-page','institution-video-page'].includes(r.kind)&&!u.hash&&!/\.(pdf|jpe?g|png|gif|webp|svg|mp4|webm|mp3|wav)$/i.test(u.pathname));
    mediaKinds[r.kind]=(mediaKinds[r.kind]||0)+1;
}
assert.equal(idsM.size,18);assert.equal(facilities.reviewedOn,'2026-12-27');assert.equal(media.reviewedOn,facilities.reviewedOn);
const digest=f=>crypto.createHash('sha256').update(fs.readFileSync(path.join(root,f))).digest('hex');
assert.equal(digest(facilityFile),'2822b38b20dc0da0cd708e4f6ff111fc2ebbb8dc1ad512a8568a933a0c9037dc');assert.equal(digest(mediaFile),'6464e1f8179abd63079df8b15403adce5cf50ecf5cc2f5fe120ac03a120bbe66');
console.log(JSON.stringify({identityCandidates:catalogue.size,priorFacilityIdentities:oldFacilities.size,facilityGaps:idsF.size,mediaReferences:idsM.size,priorMediaIdentities:oldMedia.size,facilityKinds,mediaKinds,facilityDigest:digest(facilityFile),mediaDigest:digest(mediaFile)}));
