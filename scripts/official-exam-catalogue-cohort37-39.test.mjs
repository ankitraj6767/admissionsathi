import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:39},(_,i)=>manifest(i+1));
const newer=all.slice(36);
const row=slug=>newer.flatMap(m=>m.exams).find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('exact cumulative 889/903/913/922 distinct identities and 128 dates, 33 contextual institution references',()=>{
 assert.equal(readOfficialExamManifests(all.slice(0,36)).length,889);
 assert.equal(readOfficialExamManifests(all.slice(0,37)).length,903);
 assert.equal(readOfficialExamManifests(all.slice(0,38)).length,913);
 const records=readOfficialExamManifests(all);assert.equal(records.length,922);
 const prior=readOfficialExamManifests(all.slice(0,36));
 const seen=new Set(prior.map(r=>r.identitySource));
 for(const [n,m,count,dates,refs] of [[37,newer[0],14,57,14],[38,newer[1],10,44,10],[39,newer[2],9,27,9]]){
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
test('Dayananda Sagar doctoral notices consolidated once without double-counting dates or general DSAT',()=>{
 const dsu=row('dsu-phd-entrance');
 assert.equal(row('dayananda-sagar-phd-entrance'),undefined);
 assert.equal(Object.hasOwn(expandedExamIssuerBySlug,'dayananda-sagar-phd-entrance'),false);
 assert(dsu.additionalSources.includes('https://dsu.edu.in/uploads/Ph_D_December_2026_Session_1.pdf#page=2'));
 assert.deepEqual(dsu.events.map(e=>[e.key,e.date,e.endDate??null]),[
  ['application-deadline','2026-11-05',null],['exam','2026-11-14',null],['interview','2026-11-17','2026-11-30'],['selection','2026-12-03',null],['admission-deadline','2026-12-30',null],
 ]);
 const query=searchOfficialExamCatalogue(parseOfficialExamFilters({q:'Dayananda Sagar PhD Entrance'}));
 assert.equal(query.total,1);assert.equal(query.rows[0].slug,'dsu-phd-entrance');
 assert.equal(readOfficialExamManifests(all).filter(r=>r.slug==='dsu-dsat').length,1);
});
test('admission route exact chronology, historical scopes and tentative dates; no revised date invented',()=>{
 assert.equal(event('telangana-lpcet','exam').date,'2026-05-15');
 assert.equal(event('anu-mtech-evening-entrance','exam').tentative,true);
 assert.equal(event('igdtuw-mca-cet','exam').date,'2026-07-06');
 assert.equal(event('alagappa-phd-qualifying-entrance','exam').date,'2026-09-20T10:00:00+05:30');
 assert.equal(event('pggc11-bped-pet','exam').endDate,'2026-07-16');
 assert.equal(event('pggc11-mped-entrance','exam').date,'2026-07-23T10:00:00+05:30');
 assert.equal(event('muc-ba-entrance','exam').date,'2026-07-10');
 assert.equal(event('muc-ma-entrance','exam').date,'2026-08-29T10:00:00+05:30');
 assert.equal(event('muc-phd-entrance','exam').date,'2026-03-16');
 assert.equal(row('crsu-admission-entrance').events.length,0);
 assert.equal(event('calcutta-clinical-psychology-entrance','exam').date,'2026-12-08');
 assert.equal(row('sgrduhs-phd-msc-entrance').examYear,2024);
 assert.equal(event('sgrduhs-phd-msc-entrance','exam').date,'2024-07-10');
 assert.equal(event('drrmlims-pdcc-entrance','exam').date,'2026-12-22');
 assert.equal(event('galgotias-phd-pet','interview').tentative,true);
 assert.equal(event('nirma-phd-entrance','exam').tentative,true);
 assert.equal(event('dyp-atu-phd-entrance','exam').date,'2027-01-07');
});
test('new cohorts cannot borrow literal source queries, credentials or prior retired DPU alias',()=>{
 for(const m of newer){
  for(const bad of [m.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',m.exams[0].identitySource.replace('https://','https://user:pass@')]){
   const copy=structuredClone(m);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
  }
  const copy=structuredClone(m);copy.exams[0].aliases.push('dpu-gbsrc-entrance');assert.throws(()=>readOfficialExamManifests([...all.slice(0,36),copy]),/Duplicate exam identity/);
 }
});
