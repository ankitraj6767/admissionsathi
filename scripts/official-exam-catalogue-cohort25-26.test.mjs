import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=catalogueModule.default??catalogueModule;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hostsModule.default??hostsModule;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const medical=manifest(25),other=manifest(26);
const row=(manifest,slug)=>manifest.exams.find(e=>e.slug===slug);
const event=(manifest,slug,key)=>row(manifest,slug).events.find(e=>e.key===key);
test('exact 22 medical and 14 nonmedical independent families; cumulative identity and issuer scope validated',()=>{
 const rows=readOfficialExamManifests(Array.from({length:26},(_,i)=>manifest(i+1)));
 assert.equal(rows.length,756);
 assert.equal(rows.filter(e=>e.cohort===25).length,22);
 assert.equal(rows.filter(e=>e.cohort===26).length,14);
 assert.equal(medical.exams.reduce((n,e)=>n+e.events.length,0),75);
 assert.equal(other.exams.reduce((n,e)=>n+e.events.length,0),26);
 assert.equal(medical.exams.reduce((n,e)=>n+e.institutionReferences.length,0),20);
 assert.equal(other.exams.reduce((n,e)=>n+e.institutionReferences.length,0),14);
 assert(medical.exams.every(e=>['Medical','Pharmacy','Nursing'].includes(e.category)));
 assert(other.exams.every(e=>!['Medical','Pharmacy','Nursing'].includes(e.category)));
 for(const e of [...medical.exams,...other.exams]){
  assert.equal(e.courseLinks.length,0);
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.equal(urls.some(u=>new URL(u).search),false);
  assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);
 }
});
test('medical issuer dates retain exact historical scope; distinct simultaneous exam instruments are not treated as separate sessions',()=>{
 assert.equal(event(medical,'punjab-pmnet','exam').date,'2025-06-28');
 assert.equal(event(medical,'punjab-ppbnet','exam').date,'2024-07-14');
 assert.equal(event(medical,'tn-dmer-mpharm-entrance','exam').date,'2026-08-23T10:00:00+05:30');
 assert.equal(event(medical,'svims-mpt-entrance','exam').date,'2025-10-10');
 assert.equal(event(medical,'svims-pg-ahs-cet','exam').date,'2025-09-06');
 assert.equal(event(medical,'stjohns-msc-mlt-entrance','exam').date,event(medical,'stjohns-msc-mit-entrance','exam').date);
 assert.notEqual(row(medical,'stjohns-msc-mlt-entrance').name,row(medical,'stjohns-msc-mit-entrance').name);
 assert.equal(row(medical,'cmc-ludhiana-bsc-nursing-awt').events.filter(e=>['exam','test-two'].includes(e.key)).length,2);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'SVIMS MPT Entrance'})).total,1);
});
test('nonmedical source-only distinctions, original notices and missing exam dates',()=>{
 assert.equal(event(other,'iitism-emba-entrance','exam').date,'2026-06-14');
 assert.equal(event(other,'iitism-emba-entrance','result').tentative,true);
 assert.equal(event(manifest(17),'dpu-aie-test','exam').date,'2027-04-11');
 assert.equal(event(other,'khalsa-llm-entrance','exam').date,'2026-08-19');
 assert.equal(event(other,'khalsa-kucet','exam').date,'2026-06-30');
 assert.equal(event(other,'juet-pget','exam').date,'2026-07-04');
 assert.equal(event(other,'mtu-mtech-entrance','exam').date,'2026-06-25');
 for(const slug of ['mahindra-mulet','mjpru-llm-entrance','madras-university-llm-entrance','cmru-dat'])assert(!row(other,slug).events.some(e=>e.key==='exam'));
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'Bennett BU-MAT'})).rows[0].slug,'bennett-bumat');
});
test('new cohorts reject arbitrary query strings, unrelated issuer URLs and unreviewed linked sources',()=>{
 for(const m of [medical,other]){
  for(const bad of [m.exams[0].identitySource+'?id=ev6877&tableid=1','https://pgimer.edu.in/PGIMER_PORTAL/PGIMERPORTAL/GlobalPages/JSP/seerecone.jsp?id=ev6877&tableid=1',m.exams[0].identitySource.replace('https://','https://user:pass@')]){
   const copy=structuredClone(m);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
  }
  const copy=structuredClone(m);
  copy.exams.push(copy.exams[0]);
  assert.throws(()=>readOfficialExamManifests([copy]));
 }
});

test('issuer re-review merges DPU GBSRC duplicate into the earlier exact source family',()=>{
 const rows=readOfficialExamManifests(Array.from({length:26},(_,i)=>manifest(i+1)));
 const dpu=rows.filter(e=>e.identitySource==='https://gbsrc.dpu.edu.in/admissions.aspx');
 assert.equal(dpu.length,1);assert.equal(dpu[0].slug,'dpu-aie-test');
 assert.deepEqual(dpu[0].mode,['Online (CBT)']);
 assert.deepEqual(dpu[0].events.map(e=>[e.key,e.date]),[['application-deadline','2027-02-28'],['exam','2027-04-11']]);
 assert.equal(dpu[0].courseLinks[0].slug,'mba');assert.equal(dpu[0].institutionReferences[0].programmes,'MBA; Executive MBA; BBA (Hons.)');
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'DPU GBSRC Entrance Test'})).total,1);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'dpu-gbsrc-entrance'})).rows[0].slug,'dpu-aie-test');
 assert.equal(Object.hasOwn(expandedExamIssuerBySlug,'dpu-gbsrc-entrance'),false);
});
