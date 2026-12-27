import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:31},(_,i)=>manifest(i+1));
const c30=all[29],c31=all[30];
const row=slug=>[...c30.exams,...c31.exams].find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('exact sequential cumulative 804/815/831 identities, 77 milestones and 26 institution references; no new query exceptions or guessed links',()=>{
 assert.equal(readOfficialExamManifests(all.slice(0,29)).length,804);
 assert.equal(readOfficialExamManifests(all.slice(0,30)).length,815);
 const records=readOfficialExamManifests(all);assert.equal(records.length,831);
 for(const [n,m,identities,events,refs] of [[30,c30,11,49,10],[31,c31,16,28,16]]){
  assert.equal(records.filter(e=>e.cohort===n).length,identities);
  assert.equal(m.exams.reduce((s,e)=>s+e.events.length,0),events);
  assert.equal(m.exams.reduce((s,e)=>s+e.institutionReferences.length,0),refs);
  for(const e of m.exams){
   const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
   assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
   assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
   assert.equal(urls.some(u=>new URL(u).search),false);
   assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);
   assert.equal(e.courseLinks.length,0);
  }
 }
});
test('literal distinct instruments, separate scopes and tentative schedules, historical editions retained',()=>{
 assert.equal(event('pims-aicet-ug','exam').date,'2026-07-05');
 assert.equal(event('pims-aicet-pg','exam').date,'2026-07-04');
 assert.equal(event('mgmihs-ug-pg-cet','pg-allied-exam').date,'2026-07-26');
 assert.equal(event('mgmihs-ug-pg-cet','bpt-exam').date,'2026-07-12');
 assert.equal(event('csjmu-med-entrance','exam').date,'2026-05-29');
 assert.equal(event('csjmu-mca-entrance','exam').date,'2026-06-12');
 assert.equal(event('devagiri-dsee','exam').tentative,true);
 assert.equal(event('devagiri-mca-entrance','exam').date,'2026-06-08');
 assert.equal(row('mumbai-university-llm-cet').examYear,2025);
 assert.equal(row('kaher-aiet').examYear,2024);
 assert.equal(event('cnlc-cnlet','exam').tentative,true);
 assert.match(row('law-college-durgapur-msw-entrance').conductingBody,/affiliated to Kazi Nazrul University/);
 for(const slug of ['adbu-dbu-get','adbu-integrated-mba-entrance','gsv-working-professional-entrance'])assert.equal(row(slug).events.length,0);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'DBU-GET'})).rows[0].slug,'adbu-dbu-get');
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'NIN N-CET'})).rows.find(e=>e.slug==='nin-ncet')?.slug,'nin-ncet');
});
test('both new cohorts reject arbitrary or previously approved query strings and duplicate normalized aliases',()=>{
 for(const m of [c30,c31]){
  for(const bad of [m.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',m.exams[0].identitySource.replace('https://','https://user:pass@')]){
   const copy=structuredClone(m);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
  }
 }
 const copy=structuredClone(c31);copy.exams[0].aliases.push(c30.exams[0].shortName.toUpperCase());assert.throws(()=>readOfficialExamManifests([c30,copy]),/Duplicate exam identity/);
});
