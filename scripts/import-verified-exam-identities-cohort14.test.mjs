import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(14),review={now:new Date('2026-12-27T00:00:00Z'),cohort:14};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('34 distinct source exams, 53 notices and exact issuer hosts; no collisions through cohort 14',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,34);assert.equal(d.exams.filter(e=>e.examYear===2027).length,12);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),53);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),27);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),26);
 const all=[1,2,3,4,5,6,7,8,9,10,11,12,13,14].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,511);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});





test('source-only exact state and institutional exam separation; phase dates not guessed',()=>{
 const row=slug=>source.exams.find(r=>r.slug===slug);
 assert.equal(row('punjab-bed-cet').events.find(v=>v.key==='exam').date,'2026-08-02T10:30:00+05:30');
 assert.equal(row('bihar-cet-bed').events.find(v=>v.key==='exam').tentative,true);
 assert.equal(row('assam-scert-pet').events.find(v=>v.key==='exam').date,'2026-07-12');
 assert.equal(row('ap-deecet').events.length,1);
 assert.equal(row('karunya-kee').events.find(v=>v.key==='phase1').date,'2027-01-09');
 assert.equal(row('karunya-kmat').events.length,4);
 assert.equal(row('veltech-vtueee').events.find(v=>v.key==='phase1').endDate,'2027-01-10');
 assert.equal(row('sathyabama-saeee').events.length,0);
 assert.deepEqual(row('kalasalingam-keee').aliases,['Kalasalingam KUEE']);
 assert(!source.exams.some(r=>r.slug==='kl-klmat'));
 assert.equal(row('kl-klbsat').events.find(v=>v.key==='phase2-test').date,'2027-01-09');
 assert.match(row('kl-klneet').purpose,/Not national NEET/);
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,34);assert.equal(stats.eventsToInsert,53);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,27);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='karunya-kee').exam]},review);
 assert(again.skipped.some(e=>e.slug==='karunya-kee'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2026-04-28';assert.throws(()=>validateExamIdentityData(bad,review));
});
