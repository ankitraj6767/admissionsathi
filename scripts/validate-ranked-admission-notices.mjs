import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const dir=path.resolve(process.argv[2]??'data/verified');
const raw=fs.readFileSync(path.join(dir,'ranked-admission-notices-2.json'));
assert.equal(createHash('sha256').update(raw).digest('hex'),'c11a9f504883f22f65235e0f6e3210caa32b8ba4e575e2db48bf91ed544f0821');
const data=JSON.parse(raw);
const names=fs.readdirSync(dir);
const read=f=>JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
const ids=names.filter(f=>f.includes('admission-notices')&&f!=='ranked-admission-notices-2.json').flatMap(f=>read(f).rows.map(r=>r.sourceId));
const catalogue=names.filter(f=>/^nirf-2025-cohort(?:-[2-5])?\.json$/.test(f)).flatMap(f=>read(f).institutions);
const seen=new Set(),sources=new Set(),qualifiers={published:0,revised:0,tentative:0,conditional:0};
const host=u=>u.hostname.replace(/^www\./,'');
const validDate=s=>/^\d{4}-\d{2}-\d{2}$/.test(s)&&!Number.isNaN(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s&&s>='2026-01-01'&&s<='2027-12-31';
const allowedQuery='https://academics.iitp.ac.in/index.php?Itemid=244&id=125&layout=edit&option=com_content&view=article';
assert.equal(data.reviewedOn,'2026-12-27');
assert.equal(data.rows.length,25);
let documents=0,undated=0;
for(const r of data.rows){
    assert(!seen.has(r.sourceId)&&!ids.includes(r.sourceId)&&!sources.has(r.sourceUrl));
    seen.add(r.sourceId);sources.add(r.sourceUrl);
    const c=catalogue.filter(x=>x.sourceId===r.sourceId);
    assert.equal(c.length,1);
    assert.deepEqual([r.institutionName,r.city,r.state,r.ownership,r.officialWebsite,r.rankingSource],[c[0].name,c[0].city,c[0].state,c[0].ownership,c[0].website,c[0].rankingSource]);
    const u=new URL(r.sourceUrl),d=host(new URL(r.officialWebsite));
    assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&(!u.search||r.sourceUrl===allowedQuery)&&(host(u)===d||host(u).endsWith('.'+d)));
    if(u.hash){assert(/\.pdf$/i.test(u.pathname)&&/^#page=[1-9]\d{0,3}$/.test(u.hash));documents++;}
    assert(r.programme.trim()&&r.cycle.trim()&&r.noticeState.trim()&&r.sourceScope.trim());
    if(!r.events.length){assert.equal(r.noticeState,'Application schedule not announced');undated++;}
    const eventIds=new Set();
    for(const e of r.events){
        assert(e.label.trim()&&validDate(e.date)&&(!e.endDate||(validDate(e.endDate)&&e.endDate>=e.date))&&Object.hasOwn(qualifiers,e.qualifier));
        const key=e.label+'|'+e.date;assert(!eventIds.has(key));eventIds.add(key);qualifiers[e.qualifier]++;
        assert.deepEqual(Object.keys(e).sort(),['label','date','endDate','qualifier'].sort());
    }
    assert.deepEqual(Object.keys(r).sort(),['sourceId','institutionName','city','state','ownership','officialWebsite','rankingSource','sourceUrl','programme','cycle','noticeState','sourceScope','events'].sort());
}
assert.equal(undated,1);
console.log(JSON.stringify({institutions:seen.size,previousNoticeIds:new Set(ids).size,officialPdfs:documents,officialWebpages:seen.size-documents,undatedInstitutionSchedule:undated,datedEvents:Object.values(qualifiers).reduce((a,b)=>a+b,0),qualifiers}));
