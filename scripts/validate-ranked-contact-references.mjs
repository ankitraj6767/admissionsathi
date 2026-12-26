import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=path.resolve(process.argv[2]??'data/verified');
const raw=fs.readFileSync(path.join(dir,'ranked-contact-references-6.json'));
assert.equal(createHash('sha256').update(raw).digest('hex'),'8418f6d1f0a899c9446615158553e877f01a3d75fb9bdf53b1fa28dc2ebd89a1');
const data=JSON.parse(raw);
const names=fs.readdirSync(dir);
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const ids=names.filter(f=>f.includes('institution-contact-evidence')).flatMap(f=>read(f).rows.map(r=>r.sourceId));
const catalogue=names.filter(f=>/^nirf-2025-cohort(?:-[2-5])?\.json$/.test(f)).flatMap(f=>read(f).institutions);
const seen=new Set();
const host=u=>u.hostname.replace(/^www\./,'');
assert.equal(data.reviewedOn,'2026-12-27');
assert.equal(data.rows.length,25);
let pdf=0,emails=0,phones=0,pageOnly=0;
for(const r of data.rows){
    assert(!seen.has(r.sourceId)&&!ids.includes(r.sourceId));
    seen.add(r.sourceId);
    const c=catalogue.filter(x=>x.sourceId===r.sourceId);
    assert.equal(c.length,1);
    assert.deepEqual([r.institutionName,r.city,r.state,r.officialWebsite,r.rankingSource],[c[0].name,c[0].city,c[0].state,c[0].website,c[0].rankingSource]);
    const u=new URL(r.sourceUrl),d=host(new URL(r.officialWebsite));
    const domain=h=>h===d||h.endsWith('.'+d);
    assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&domain(host(u)));
    if(u.hash){assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)&&r.sourceScope.toLowerCase().includes('historical'));pdf++;}
    if(r.email){assert(/^[a-z0-9._-]+@[a-z0-9.-]+$/.test(r.email)&&domain(r.email.split('@')[1]));emails++;}
    if(r.phone){assert(/^\+91(?:(?:431|542|661|326|824|141|771|294|671|612)\d{7}|(?:1905|1262)\d{6})$/.test(r.phone));phones++;}
    if(!r.phone&&!r.email)pageOnly++;
    assert(r.label.trim()&&r.sourceScope.trim());
    assert.deepEqual(Object.keys(r).sort(),['sourceId','institutionName','city','state','officialWebsite','rankingSource','sourceUrl','label','sourceScope','email','phone'].sort());
}
assert.equal(pdf,1);
console.log(JSON.stringify({institutions:seen.size,previousContactIds:new Set(ids).size,officialWebpages:seen.size-pdf,historicalOfficialPdf:pdf,roleMailboxes:emails,officeLandlines:phones,pageOnly}));
