import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=path.resolve(process.argv[2]??'data/verified');
const raw=fs.readFileSync(path.join(dir,'ranked-campus-media-4.json'));
assert.equal(createHash('sha256').update(raw).digest('hex'),'d79b6a487aea6fc1f23eb9d1c51a510d76c61bf04cdc67b4690221d06ada3293');
const data=JSON.parse(raw);
const names=fs.readdirSync(dir);
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const ids=names.filter(f=>/^institution-media-references-[123]\.json$/.test(f)).flatMap(f=>read(f).rows.map(r=>r.sourceId));
const catalogue=names.filter(f=>/^nirf-2025-cohort(?:-[2-5])?\.json$/.test(f)).flatMap(f=>read(f).institutions);
const seen=new Set(),sources=new Set();
const host=u=>u.hostname.replace(/^www\./,'');
assert.equal(data.reviewedOn,'2026-12-27');
assert.equal(data.rows.length,25);
let documents=0,tours=0,galleries=0;
for(const r of data.rows){
    assert(!seen.has(r.sourceId)&&!ids.includes(r.sourceId)&&!sources.has(r.sourceUrl));
    seen.add(r.sourceId);sources.add(r.sourceUrl);
    const c=catalogue.filter(x=>x.sourceId===r.sourceId);
    assert.equal(c.length,1);
    assert.deepEqual([r.institutionName,r.city,r.state,r.ownership,r.officialWebsite,r.rankingSource],[c[0].name,c[0].city,c[0].state,c[0].ownership,c[0].website,c[0].rankingSource]);
    const u=new URL(r.sourceUrl),d=host(new URL(r.officialWebsite));
    assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&(host(u)===d||host(u).endsWith('.'+d)));
    if(r.kind==='photo-document'){assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)&&r.sourceScope.includes('physical page '));documents++;}
    else {assert(!u.hash&&!/\.(pdf|jpe?g|png|gif|webp|svg|mp4|webm|mp3|wav)$/i.test(u.pathname));if(r.kind==='photo-gallery')galleries++;else if(r.kind==='campus-tour-page')tours++;else throw new Error('Unapproved kind');}
    assert(r.title.trim()&&r.sourceScope.trim());
    assert.deepEqual(Object.keys(r).sort(),['sourceId','institutionName','city','state','ownership','officialWebsite','rankingSource','sourceUrl','kind','title','sourceScope'].sort());
}
console.log(JSON.stringify({institutions:seen.size,previousMediaIds:new Set(ids).size,sourceDocuments:documents,campusTourPages:tours,galleryPages:galleries}));
