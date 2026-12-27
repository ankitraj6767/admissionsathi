import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(10),review={now:new Date('2026-12-27T00:00:00Z'),cohort:10};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('27 distinct source exams, 39 notices and exact issuer hosts; no collisions through cohort 10',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,27);assert.equal(d.exams.filter(e=>e.examYear===2027).length,5);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),39);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),4);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),15);
 const all=[1,2,3,4,5,6,7,8,9,10].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,393);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});

test('exact 2027 announcements and historical dates without admission availability claims',()=>{
 const row=slug=>source.exams.find(r=>r.slug===slug);
 assert.equal(row('cdac-ccat').events[0].endDate,'2026-12-29');
 assert.equal(row('cdac-ccat').events[1].date,'2027-01-09');
 assert.equal(row('cdac-ccat').events[1].endDate,'2027-01-10');
 assert.equal(row('tjee').events.find(v=>v.key==='exam').tentative,true);
 assert.equal(row('puducherry-pcnet').examYear,2024);
 assert.equal(row('hpu-bed-entrance').examYear,2023);
 assert.equal(row('sspu-seet').events.length,0);
 assert.equal(row('nta-acc-cee').examYear,2027);
 assert.equal(row('ugc-net').examYear,2026);
 assert.match(row('csir-ugc-net').purpose,/PhD admission/);
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,27);assert.equal(stats.eventsToInsert,39);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,4);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='tjee').exam]},review);
 assert(again.skipped.some(e=>e.slug==='tjee'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-02-11';assert.throws(()=>validateExamIdentityData(bad,review));
});
