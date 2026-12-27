import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters,resolveRetiredOfficialExamSlug}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const bytes=n=>readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url));
const all=Array.from({length:35},(_,i)=>JSON.parse(bytes(i+1)));
const latest=all[34];
const row=slug=>latest.exams.find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('12 distinct source identities, 34 same-edition milestones, 8 explicit tentative dates, 11 contextual refs',()=>{
 const prior=readOfficialExamManifests(all.slice(0,34));assert.equal(prior.length,869);
 const records=readOfficialExamManifests(all);assert.equal(records.length,881);
 assert.equal(records.filter(e=>e.cohort===35).length,12);
 assert.equal(latest.exams.reduce((s,e)=>s+e.events.length,0),34);
 assert.equal(latest.exams.reduce((s,e)=>s+e.events.filter(v=>v.tentative).length,0),8);
 assert.equal(latest.exams.reduce((s,e)=>s+e.institutionReferences.length,0),11);
 assert.deepEqual({identities:records.length,events:records.reduce((n,e)=>n+e.events.length,0),courseCandidates:records.reduce((n,e)=>n+e.courseLinks.length,0),institutionReferences:records.reduce((n,e)=>n+e.institutionReferences.length,0)},{identities:881,events:1535,courseCandidates:294,institutionReferences:716});
 assert.equal(createHash('sha256').update(bytes(35)).digest('hex'),'827d1a0a303943c2f9343a0823e1d9432addb1a44f5146dd8186119614d9b43e');
 for(const e of latest.exams){
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl),...e.institutionReferences.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.equal(urls.some(u=>new URL(u).search),false);
  assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);assert.equal(e.courseLinks.length,0);
  assert(!prior.some(p=>p.identitySource===e.identitySource));
 }
});
test('combined courses/rounds stay single; distinct CITD qualification instruments preserve separate dates',()=>{
 for(const [query,slug] of [['SCERT Delhi D.El.Ed/DPSE CBT','delhi-scert-deled-dpse-cbt'],['IIPCET','iip-cet'],['ISTC Entrance Exam','istc-entrance'],['CIPET CAT','cipet-cat']]){
  const result=searchOfficialExamCatalogue(parseOfficialExamFilters({q:query}));assert.equal(result.total,1);assert.equal(result.rows[0].slug,slug);
 }
 assert.equal(event('delhi-scert-deled-dpse-cbt','exam').date,'2026-05-24');assert.equal(event('delhi-scert-deled-dpse-cbt','exam').endDate,'2026-05-28');assert.equal(event('delhi-scert-deled-dpse-cbt','exam').tentative,true);
 assert.equal(event('cipet-cat','exam').date,'2026-06-07');assert.equal(event('istc-entrance','exam').date,'2026-07-05');
 assert.equal(event('iip-cet','round2-exam').date,'2026-09-07');
 assert.equal(event('citd-diploma-admission-test','exam').date,'2026-05-24');assert.equal(event('citd-diploma-lateral-entry-test','exam').date,'2026-06-15');
 assert.equal(event('citd-diploma-lateral-entry-test','exam').tentative,true);
 assert.equal(row('citd-diploma-admission-test').level,'University');assert.equal(row('citd-diploma-lateral-entry-test').level,'University');
});
test('doctoral institutions remain distinct from common UG/PG mechanisms; no post-edition events',()=>{
 for(const [slug,date] of [['kiss-phd-entrance','2026-08-23'],['sspu-phd-entrance','2026-12-13'],['upes-phd-ret','2026-12-11'],['cvru-bilaspur-phd-entrance','2026-08-23'],['utkal-culture-phd-ret','2026-07-14'],['utkal-culture-pg-entrance','2026-08-17']])assert.equal(event(slug,'exam').date,date);
 assert.deepEqual(row('sspu-phd-entrance').events.map(e=>e.key),['apply','admit','exam','result','interaction']);
 assert.deepEqual(row('upes-phd-ret').events.map(e=>e.key),['application-deadline','exam','result']);
 const invalid=structuredClone(latest);invalid.exams.find(e=>e.slug==='sspu-phd-entrance').events.push({key:'merit',event:'Post-edition merit date',date:'2027-01-10',sourceUrl:row('sspu-phd-entrance').identitySource,tentative:false});
 assert.throws(()=>readOfficialExamManifests([invalid]),/outside edition window/);
});
test('preserves Assam and DPU dedup and exact-query denial in new ordinary issuer records',()=>{
 const records=readOfficialExamManifests(all);
 assert.equal(records.filter(r=>r.slug==='assam-scert-pet').length,1);
 assert.equal(records.some(r=>r.slug==='assam-deled-pet'),false);
 assert.equal(resolveRetiredOfficialExamSlug('dpu-gbsrc-entrance'),'dpu-aie-test');
 assert.equal(records.some(r=>r.slug==='dpu-gbsrc-entrance'),false);
 assert.equal(records.filter(r=>r.slug==='dpu-aie-test').length,1);
 const illegalQuery=new URL(latest.exams[0].identitySource);illegalQuery.search='?FileId=1';
 for(const bad of [illegalQuery.href,'https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',latest.exams[0].identitySource.replace('https://','https://user:pass@')]){
  const copy=structuredClone(latest);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
 }
});
