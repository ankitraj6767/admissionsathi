import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:33},(_,i)=>manifest(i+1));
const medical=all[31],other=all[32];
const row=slug=>[...medical.exams,...other.exams].find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('exact 831/841/856 cumulative identities, 66 new calendar facts and 24 contextual institution references',()=>{
 assert.equal(readOfficialExamManifests(all.slice(0,31)).length,831);
 assert.equal(readOfficialExamManifests(all.slice(0,32)).length,841);
 const records=readOfficialExamManifests(all);assert.equal(records.length,856);
 for(const [n,m,identities,events,refs] of [[32,medical,10,47,9],[33,other,15,19,15]]){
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
 assert.equal(records.filter(e=>e.slug==='dpu-aie-test').length,1);
 assert.equal(records.filter(e=>e.slug==='dpu-gbsrc-entrance').length,0);
 assert.equal(row('dpu-ainet').category,'Nursing');
});
test('independent entrance instruments, exact source dates and unverified sitting dates withheld',()=>{
 assert.equal(event('niphtr-mph-entrance','exam').tentative,true);
 assert.equal(event('icmr-nihr-bhubaneswar-mph-entrance','exam').date,'2026-09-12');
 assert.equal(event('wbuhs-pdf-pdcc-entrance','exam').tentative,true);
 assert.equal(event('srhu-nee','exam').date,'2026-06-07');
 assert.equal(event('srhu-pdcpee','exam').date,'2026-05-28');
 assert.equal(event('dpu-ainet','exam').date,'2026-06-28');
 assert.equal(event('mh-pg-allied-health-cet','exam').date,'2026-10-30');
 assert.equal(event('malnad-mca-entrance','exam').date,'2026-11-19T10:00:00+05:30');
 assert.equal(event('dibrugarh-msw-entrance','exam').date,'2026-06-28T13:30:00+05:30');
 assert.equal(event('iitism-ma-entrance','exam').date,'2026-06-07');
 assert.equal(event('presidency-pg-open-quota-entrance','exam').tentative,true);
 assert.equal(event('cnlu-msc-csdf-et','exam').tentative,true);
 assert.equal(row('sahe-spcat').examYear,2025);
 for(const slug of ['vishwakarma-vunet','mit-vishwaprayaag-design-entrance','iihm-echat','ihms-kotdwar-entrance','indus-iumat','teri-sas-entrance'])assert.equal(row(slug).events.length,0);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'IIHM eCHAT'})).total,1);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'DPU GBSRC Entrance Test'})).rows[0].slug,'dpu-aie-test');
});
test('new records reject source queries and retired DPU alias collisions, preserving all strict prior pins',()=>{
 for(const m of [medical,other]){
  for(const bad of [m.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',m.exams[0].identitySource.replace('https://','https://user:pass@')]){
   const copy=structuredClone(m);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
  }
  const copy=structuredClone(m);copy.exams[0].aliases.push('DPU-GBSRC-ENTRANCE');assert.throws(()=>readOfficialExamManifests([...all.slice(0,31),copy]),/Duplicate exam identity/);
 }
});
