import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(13),review={now:new Date('2026-12-27T00:00:00Z'),cohort:13};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('25 distinct source exams, 25 notices and exact issuer hosts; no collisions through cohort 13',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,25);assert.equal(d.exams.filter(e=>e.examYear===2027).length,16);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),25);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),12);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),22);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12,13].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,477);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});




test('IIM test-cycle dates, international day-only precision and no artificial recurring dates',()=>{
 const row=slug=>source.exams.find(r=>r.slug===slug);
 assert.equal(row('iimb-pgpem-phd-test').events.find(v=>v.key==='test2').date,'2027-01-31T10:00:00+05:30');
 assert.equal(row('iimk-emat').events[0].endDate,'2027-01-31');
 assert.equal(row('iimk-emat').events.length,1);
 assert(row('iiml-pgpwe-entrance').events.every(v=>v.key.endsWith('-apply')));
 assert.equal(row('iimrohtak-rat').events.find(v=>v.key==='exam').tentative,true);
 assert.equal(row('collegeboard-sat').level,'International');
 assert(row('collegeboard-sat').events.every(e=>e.date.length===10));
 assert.equal(row('icsi-cseet').events[0].date,'2026-10-31');
 assert.equal(row('meghalaya-gnm-anm-cee').events.length,0);
 assert.equal(row('mats-admission-entrance').events.length,2);
 assert(!source.exams.some(e=>e.slug.includes('apjee')||e.slug.includes('nsee')));
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,25);assert.equal(stats.eventsToInsert,25);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,12);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='iimb-pgpem-phd-test').exam]},review);
 assert(again.skipped.some(e=>e.slug==='iimb-pgpem-phd-test'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-10-23';assert.throws(()=>validateExamIdentityData(bad,review));
});
