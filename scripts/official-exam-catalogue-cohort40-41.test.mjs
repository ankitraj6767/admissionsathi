import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:41},(_,i)=>manifest(i+1));
const newer=all.slice(39);
const row=slug=>newer.flatMap(m=>m.exams).find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('exact cumulative 922/932/944 distinct identities and 66 dates, 22 contextual institution references',()=>{
 assert.equal(readOfficialExamManifests(all.slice(0,39)).length,922);
 assert.equal(readOfficialExamManifests(all.slice(0,40)).length,932);
 const records=readOfficialExamManifests(all);assert.equal(records.length,944);
 const prior=readOfficialExamManifests(all.slice(0,39));
 const seen=new Set(prior.map(r=>r.identitySource));
 for(const [n,m,count,dates,refs] of [[40,newer[0],10,42,10],[41,newer[1],12,24,12]]){
  assert.equal(records.filter(e=>e.cohort===n).length,count);
  assert.equal(m.exams.reduce((s,e)=>s+e.events.length,0),dates);
  assert.equal(m.exams.reduce((s,e)=>s+e.institutionReferences.length,0),refs);
  for(const e of m.exams){
   const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl),...e.institutionReferences.map(v=>v.sourceUrl)];
   assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
   assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
   assert.equal(urls.some(u=>new URL(u).search),false);
   assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);assert.equal(e.courseLinks.length,0);
   assert(!seen.has(e.identitySource));seen.add(e.identitySource);
  }
 }
});

test('exact medical institute schedules preserve edition and campus, no inferred dates',()=>{
 assert.equal(event('sri-aurobindo-pdf-pdcc-entrance','exam').endDate,'2026-01-10');
 assert.equal(event('aiims-patna-pdf-entrance','exam').date,'2026-06-28');
 assert.equal(event('aiims-rishikesh-phd-entrance','exam').date,'2026-07-06');
 assert.equal(event('aiims-rishikesh-pdf-entrance','exam').date,'2026-07-24');
 assert.equal(event('aiims-rishikesh-msc-medical-entrance','exam').date,'2026-07-30');
 assert.equal(row('aiims-rishikesh-mph-entrance').examYear,2027);
 assert.equal(event('sctimst-mph-mtech-entrance','exam').date,'2026-05-30');
 assert.equal(event('aiims-raipur-post-basic-nursing-entrance','exam').date,'2027-02-10');
});
test('conservative programme groupings, explicit conflicting dates abstain and distinct theology issuers',()=>{
 assert.equal(event('iitk-online-pg-entrance','application-deadline').date,'2026-07-01');
 assert.equal(row('iitk-online-pg-entrance').events.length,1);
 assert.equal(event('mse-pg-entrance','exam').date,'2026-05-31');
 assert.equal(event('mse-pg-entrance','ma-counselling').endDate,'2026-07-03');
 assert.equal(row('medicaps-musat-mlat').events.length,0);
 assert.equal(row('dmcte-admission-entrance').examYear,2025);
 assert.equal(event('sbcollege-msw-entrance','second-batch-exam').date,'2026-06-03');
 assert.equal(event('sbcollege-msw-entrance','second-batch-interview'),undefined);
 assert.equal(event('serampore-theology-entrance','bd-exam').date,'2027-01-06');
 assert.equal(event('bishops-college-theology-entrance','exam').date,'2026-02-25');
 assert.notEqual(row('serampore-theology-entrance').conductingBody,row('bishops-college-theology-entrance').conductingBody);
});
test('new manifests cannot borrow literal prior query sources or retired DPU alias',()=>{
 for(const m of newer){
  for(const bad of [m.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',m.exams[0].identitySource.replace('https://','https://user:pass@')]){
   const copy=structuredClone(m);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
  }
  const copy=structuredClone(m);copy.exams[0].aliases.push('dpu-gbsrc-entrance');assert.throws(()=>readOfficialExamManifests([...all.slice(0,39),copy]),/Duplicate exam identity/);
 }
});
