import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=catalogueModule.default??catalogueModule;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hostsModule.default??hostsModule;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const medical=manifest(27),other=manifest(28);
const row=(m,slug)=>m.exams.find(e=>e.slug===slug);
const event=(m,slug,key)=>row(m,slug).events.find(e=>e.key===key);
test('18 medical and 17 nonmedical distinct families validated across 28 manifests',()=>{
 const rows=readOfficialExamManifests(Array.from({length:28},(_,i)=>manifest(i+1)));
 assert.equal(rows.length,791);
 assert.equal(rows.filter(e=>e.cohort===27).length,18);
 assert.equal(rows.filter(e=>e.cohort===28).length,17);
 assert.equal(medical.exams.reduce((n,e)=>n+e.events.length,0),57);
 assert.equal(other.exams.reduce((n,e)=>n+e.events.length,0),36);
 assert.equal(medical.exams.reduce((n,e)=>n+e.institutionReferences.length,0),13);
 assert.equal(other.exams.reduce((n,e)=>n+e.institutionReferences.length,0),17);
 for(const e of [...medical.exams,...other.exams]){
  assert.equal(e.courseLinks.length,0);
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.deepEqual(exactExamIssuerQueryUrls[e.slug]??[],[...new Set(urls.filter(u=>new URL(u).search))].sort());
 }
 assert.equal(other.exams.some(e=>['Medical','Nursing','Pharmacy'].includes(e.category)),false);
});
test('four TMC families permit only their own five exact literal public FileId URLs and page fragments',()=>{
 const example=row(medical,'tmc-msc-nmt-cet');
 const s=example.identitySource;
 assert.equal(s,'https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1');
 for(const bad of [s.replace('1342','1415'),s.replace('1342','9999'),s.replace('1342','01342'),s.replace('FileId','fileid'),s.replace('DownloadFile','downloadfile'),s.replace('#page=1','#page=2'),s.replace('#page=1',''),s.replace('#page=1','&FileId=1342#page=1'),s.replace('#page=1','&token=private#page=1'),s.replace('https://','https://user:pass@'),s.replace('https://','http://'),s.replace('tmc.gov.in','tmc.gov.in:443')]){
  const copy=structuredClone(medical);
  row(copy,example.slug).identitySource=bad;
  assert.throws(()=>readOfficialExamManifests([copy]));
 }
 const ordinary=structuredClone(other);
 ordinary.exams[0].identitySource+='?FileId=1342';
 assert.throws(()=>readOfficialExamManifests([ordinary]));
 const duplicate=structuredClone(medical);
 duplicate.exams.push(duplicate.exams[0]);
 assert.throws(()=>readOfficialExamManifests([duplicate]));
});
test('exact historical schedules retain scope, no fabricated days or split test stages',()=>{
 assert.equal(event(other,'sndt-cdoe-bms-mba-cet','exam').date,'2026-10-10');
 assert.equal(event(other,'sndt-mca-m-cet','exam').date,'2026-08-23');
 assert.equal(event(other,'chandigarh-bed-cet','exam').date,'2026-07-12');
 assert.equal(event(other,'nagaon-nupget','exam').tentative,true);
 assert.equal(event(other,'lncpe-bped-admission-test','exam').date,'2026-07-09');
 assert.equal(event(other,'lncpe-mpes-admission-test','exam').date,'2026-07-13');
 assert.equal(event(other,'arunachal-apupet','revised-notice').date,'2026-08-20');
 assert(!row(other,'arunachal-apupet').events.some(e=>e.key==='exam'));
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'SNDT CDOE CET'})).total,1);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'TMC M.Sc NMT CET'})).total,1);
});
