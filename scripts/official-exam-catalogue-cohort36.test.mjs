import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:36},(_,i)=>manifest(i+1)),latest=all[35];
const row=slug=>latest.exams.find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('8 distinct medical families, 33 calendar milestones, 8 contextual refs and global exact dedup',()=>{
 const prior=readOfficialExamManifests(all.slice(0,35));assert.equal(prior.length,881);
 const records=readOfficialExamManifests(all);assert.equal(records.length,889);
 assert.equal(records.filter(e=>e.cohort===36).length,8);
 assert.equal(latest.exams.reduce((s,e)=>s+e.events.length,0),33);
 assert.equal(latest.exams.reduce((s,e)=>s+e.institutionReferences.length,0),8);
 for(const e of latest.exams){
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.equal(urls.some(u=>new URL(u).search),false);
  assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);
  assert.equal(e.courseLinks.length,0);
  assert(!prior.some(p=>p.identitySource===e.identitySource));
 }
 assert.equal(records.filter(e=>e.slug==='dpu-aie-test').length,1);
 assert.equal(records.filter(e=>e.slug==='assam-scert-pet').length,1);
 assert(!records.some(e=>['dpu-gbsrc-entrance','assam-deled-pet'].includes(e.slug)));
});
test('historical health entrances, separate institutional/doctoral scopes and exact tentative dates',()=>{
 assert.equal(row('rims-imphal-mphil-clinical-psychology-entrance').examYear,2025);
 assert.equal(event('rims-imphal-mphil-clinical-psychology-entrance','exam').date,'2025-06-22');
 assert.equal(event('lgbrimh-dpn-entrance','exam').date,'2024-08-09');
 assert.equal(event('knruhs-mph-entrance','exam').date,'2026-04-19');
 assert.equal(event('nia-jaipur-phd-entrance','exam').tentative,true);
 assert.equal(event('nis-chennai-phd-entrance','exam').date,'2025-11-26');
 assert.equal(event('itra-jamnagar-phd-entrance','exam').tentative,true);
 assert.equal(event('dypes-kolhapur-aicet','exam').date,'2025-06-13');
 assert.equal(event('mgumst-jaipur-admission-entrance','exam').date,'2026-06-09');
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'DYPES Kolhapur AICET'})).total,1);
});
test('new ordinary issuer records reject arbitrary query strings and old literal exceptions',()=>{
 for(const bad of [latest.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',latest.exams[0].identitySource.replace('https://','https://user:pass@')]){
  const copy=structuredClone(latest);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
 }
});
