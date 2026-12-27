import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:46},(_,i)=>manifest(i+1));
const newer=all.slice(43);
const row=slug=>newer.flatMap(m=>m.exams).find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('exact cumulative 968/977/998/1003 distinct identities and 110 dates, 35 contextual institution references',()=>{
 assert.equal(readOfficialExamManifests(all.slice(0,43)).length,968);
 assert.equal(readOfficialExamManifests(all.slice(0,44)).length,977);
 assert.equal(readOfficialExamManifests(all.slice(0,45)).length,998);
 const records=readOfficialExamManifests(all);assert.equal(records.length,1003);
 const prior=readOfficialExamManifests(all.slice(0,43));
 const seen=new Set(prior.map(r=>r.identitySource));
 for(const [n,m,count,dates,refs] of [[44,newer[0],9,38,9],[45,newer[1],21,55,21],[46,newer[2],5,17,5]]){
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


test('independent family scopes and exact dated source boundaries',()=>{
 assert.equal(event('iimk-bms-aptitude-test','exam').date,'2027-04-11T14:00:00+05:30');
 assert.equal(event('nism-aptitude-test','exam').tentative,true);
 assert.equal(row('gsfcu-umat').examYear,2025);
 assert.equal(row('vit-law-aiat').examYear,2026);
 assert.equal(event('shivaji-university-admission-entrance','exam').tentative,true);
 assert.equal(event('lnmiit-mtech-entrance','exam').date,'2026-12-10');
 assert.equal(event('lnmiit-phd-entrance','exam').date,'2026-12-02');
 assert.equal(event('iiitdm-kurnool-phd-entrance','exam').tentative,true);
 assert.equal(row('du-grs-advanced-diploma-entrance').events.length,0);
 assert.equal(row('kmc-language-diploma-entrance').events.length,0);
 assert.equal(event('aiims-bilaspur-phd-entrance','correction').event,'Last date to regularize rejected applications');
 const gp=newer[0].exams.find(r=>r.slug.includes('gorakhpur'));assert(gp.events.every(e=>e.sourceUrl.endsWith('#page=2')));
});
test('new manifests cannot borrow prior literal queries, broaden issuer scope, or reuse retired DPU alias',()=>{
 for(const m of newer){
  for(const bad of [m.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',m.exams[0].identitySource.replace('https://','https://user:pass@')]){
   const copy=structuredClone(m);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
  }
  const copy=structuredClone(m);copy.exams[0].aliases.push('dpu-gbsrc-entrance');assert.throws(()=>readOfficialExamManifests([...all.slice(0,43),copy]),/Duplicate exam identity/);
 }
});
