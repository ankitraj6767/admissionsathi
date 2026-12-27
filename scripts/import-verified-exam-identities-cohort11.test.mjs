import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const load=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=load(11),review={now:new Date('2026-12-27T00:00:00Z'),cohort:11};
const identity=s=>s.normalize('NFKC').toLowerCase().replace(/[^a-z0-9]/g,'');
test('31 distinct source exams, 50 notices and exact issuer hosts; no collisions through cohort 11',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,31);assert.equal(d.exams.filter(e=>e.examYear===2027).length,5);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),50);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),3);
 assert.equal(d.exams.reduce((n,e)=>n+e.institutionReferences.length,0),29);
 const all=[1,2,3,4,5,6,7,8,9,10,11].flatMap(n=>load(n).exams),keys=new Set();
 assert.equal(all.length,424);
 for(const e of all)for(const k of new Set([e.slug,e.name,e.shortName,...e.aliases].map(identity))){assert(!keys.has(k));keys.add(k);}
 for(const e of d.exams){const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());}
});


test('exact high-volume admissions dates, distinct exam families and no inferred recurrence',()=>{
 const row=slug=>source.exams.find(r=>r.slug===slug);
 assert.equal(row('mica-micat').events.find(v=>v.key==='ii-test').date,'2027-02-12');
 assert.equal(row('mica-micat').events.find(v=>v.key==='ii-apply').endDate,'2027-01-30');
 assert.equal(row('mica-micat').events.filter(v=>v.key.endsWith('-test')).length,2);
 assert.equal(row('xim-xgmt').events.find(v=>v.key==='exam').date,'2027-01-17');
 assert.equal(row('ibs-ibsat').events.find(v=>v.key==='final-test').endDate,'2026-12-27');
 assert.equal(row('mp-anmtst').events.find(v=>v.key==='exam').tentative,true);
 assert.equal(row('nsu-nsuee').events.find(v=>v.key==='exam').date,'2026-07-14');
 assert.equal(row('ustm-phd-entrance').events.find(v=>v.key==='exam').date,'2027-01-28');
 assert.equal(row('cru-phd-pet').conductingBody,'Children’s Research University Gandhinagar');
 assert.equal(row('sgbau-phd-pet').events.length,0);
});
test('dry planner defers unmatched course candidates and rejects modified evidence',()=>{
 const docs={exams:[],examdates:[],courses:[]};const p=planExamIdentities('fixture',source,docs,review);const stats=summary(p);
 assert.equal(stats.identitiesToInsert,31);assert.equal(stats.eventsToInsert,50);assert.equal(stats.courseLinksToInsert,0);assert.equal(p.deferredCourseLinks.length,3);
 const again=planExamIdentities('fixture',source,{...docs,exams:[p.inserts.find(x=>x.exam.slug==='mica-micat').exam]},review);
 assert(again.skipped.some(e=>e.slug==='mica-micat'));assert.notEqual(planHash(again),planHash(p));
 const bad=structuredClone(source);bad.exams[0].events[0].date='2025-05-24';assert.throws(()=>validateExamIdentityData(bad,review));
});
