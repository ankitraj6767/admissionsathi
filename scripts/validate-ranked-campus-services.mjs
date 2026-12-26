import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=path.resolve(process.argv[2]??'data/verified');
const file=path.join(dir,'ranked-campus-services-2.json');
const raw=fs.readFileSync(file);
assert.equal(createHash('sha256').update(raw).digest('hex'),'bf2d27b64f2dd7ca414fa86e796a03fb49f299236ca5ae997597d806314c36c0');
const data=JSON.parse(raw);
const names=fs.readdirSync(dir);
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const ids=names.filter(f=>f.includes('campus-facilities')).flatMap(f=>read(f).institutions.map(r=>r.sourceId));
const catalogue=names.filter(f=>/^nirf-2025-cohort(?:-[2-5])?\.json$/.test(f)).flatMap(f=>read(f).institutions);
const seen=new Set();
const host=u=>u.hostname.replace(/^www\./,'');
assert.equal(data.reviewedOn,'2026-12-27');
assert.equal(data.rows.length,18);
let pdf=0;
for(const r of data.rows){
    assert(!seen.has(r.sourceId)&&!ids.includes(r.sourceId));
    seen.add(r.sourceId);
    const c=catalogue.filter(x=>x.sourceId===r.sourceId);
    assert.equal(c.length,1);
    assert.deepEqual([r.institutionName,r.city,r.state,r.officialWebsite,r.rankingSource],[c[0].name,c[0].city,c[0].state,c[0].website,c[0].rankingSource]);
    const u=new URL(r.sourceUrl),d=host(new URL(r.officialWebsite));
    assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&!u.search&&(host(u)===d||host(u).endsWith('.'+d)));
    if(u.hash){assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash)&&r.campusScope.includes('historical'));pdf++;}
    assert(r.reviewNote.trim()&&r.sourceKind.trim()&&r.campusScope.trim());
    assert.deepEqual(Object.keys(r).sort(),['sourceId','institutionName','city','state','officialWebsite','rankingSource','sourceUrl','sourceKind','campusScope','reviewNote'].sort());
}
assert.equal(pdf,1);
console.log(JSON.stringify({institutions:seen.size,previousFacilityIds:new Set(ids).size,officialWebpages:seen.size-pdf,historicalOfficialPdfs:pdf}));
