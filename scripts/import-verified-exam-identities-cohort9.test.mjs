import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(9),review={now:new Date('2026-12-27T00:00:00Z'),cohort:9};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('32 distinct source exams, 28 notices and exact issuer hosts; no collisions through cohort 9',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,32);assert.equal(d.exams.filter(e=>e.examYear===2027).length,7);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),28);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),7);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),28);
 const all=[1,2,3,4,5,6,7,8,9].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,366);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});
test('exact historical and upcoming notices, no course-paper or date padding',()=>{
 const row=slug=>source.exams.find(r=>r.slug===slug);
 assert.equal(row('manipur-nursing-pharmacy-allied-cee').events[0].date,'2026-06-07T10:00:00+05:30');
 assert.equal(row('manipur-anm-entrance').events[0].date,'2026-06-07T14:00:00+05:30');
 assert.equal(row('manipur-msc-nursing-entrance').events[0].date,'2026-06-07T14:00:00+05:30');
 assert.equal(row('mizoram-nursing-gnm-anm-cee').events.length,0);
 assert.equal(row('ripans-pg-entrance').events.filter(v=>v.key.endsWith('-test')).length,2);
 assert.match(row('ripans-pg-entrance').purpose,/GPAT only/);
 assert.equal(row('koppal-kuet').events.length,1);
 assert.equal(row('clujammu-clujet').events.find(v=>v.key==='exam').tentative,true);
 assert.equal(row('gauhati-med-entrance').events.find(v=>v.key==='exam').date,'2027-01-03T10:30:00+05:30');
 assert.equal(row('nimhans-phd-pdf-entrance').examYear,2027);
 assert.equal(row('nimhans-phd-pdf-entrance').events[0].date,'2026-12-12');
 assert.equal(row('nalsar-nmet-pg').events.length,0);
});
test('dry planner defers all seven unmatched course candidates and refuses mutated exact evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,32);assert.equal(stats.eventsToInsert,28);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,7);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='manipur-nursing-pharmacy-allied-cee').exam]},review);
 assert(again.skipped.some(e=>e.slug==='manipur-nursing-pharmacy-allied-cee'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-06-08T10:00:00+05:30';assert.throws(()=>validateExamIdentityData(bad,review));
});
