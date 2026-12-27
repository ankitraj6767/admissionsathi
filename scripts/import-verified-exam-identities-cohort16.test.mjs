import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(16),review={now:new Date('2026-12-27T00:00:00Z'),cohort:16};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('21 distinct source exams, 29 notices and exact issuer hosts; no collisions through cohort 16',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,21);assert.equal(d.exams.filter(e=>e.examYear===2027).length,10);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),29);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),3);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),21);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,553);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});







test('separate scope and exact timetable, no inferred examination date from counselling',()=>{
 const row=s=>source.exams.find(r=>r.slug===s);
 const date=(s,k)=>row(s).events.find(v=>v.key===k).date;
 assert.equal(date('ihbas-mcp-entrance','test'),'2026-11-29');
 assert.equal(date('neigrihms-msc-nursing','test'),'2026-08-02');
 assert.equal(date('tanuvas-pg-entrance','test'),'2027-01-06');
 assert(row('tanuvas-pg-entrance').events.every(e=>e.tentative));
 assert.equal(row('ap-agricet').events.length,0);
 assert.equal(row('tg-agricet').events.length,0);
 assert.equal(row('tg-agrienggcet').events.length,0);
 assert.equal(date('amity-phd-pet','noida-test'),'2027-01-11');
 assert.equal(date('symbiosis-phd-pet','test'),'2027-01-09');
 assert(row('symbiosis-phd-pet').events.every(e=>e.tentative));
 assert.equal(row('aiish-baslp-entrance').examYear,2025);
 assert.equal(date('pec-phd-entrance','test'),'2026-12-06');
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,21);assert.equal(stats.eventsToInsert,29);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,3);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='ihbas-mcp-entrance').exam]},review);
 assert(again.skipped.some(e=>e.slug==='ihbas-mcp-entrance'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-04-28';assert.throws(()=>validateExamIdentityData(bad,review));
});
