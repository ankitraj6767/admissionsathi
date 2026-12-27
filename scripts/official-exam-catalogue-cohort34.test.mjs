import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:34},(_,i)=>manifest(i+1));
const latest=all[33];
const row=slug=>latest.exams.find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('13 additional independent identities, 36 structured dates and 22 institution references yield exact cumulative 869',()=>{
 const prior=readOfficialExamManifests(all.slice(0,33));
 assert.equal(prior.length,856);
 const records=readOfficialExamManifests(all);assert.equal(records.length,869);
 assert.equal(records.filter(e=>e.cohort===34).length,13);
 assert.equal(latest.exams.reduce((s,e)=>s+e.events.length,0),36);
 assert.equal(latest.exams.reduce((s,e)=>s+e.institutionReferences.length,0),22);
 for(const e of latest.exams){
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.equal(urls.some(u=>new URL(u).search),false);
  assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);
  assert.equal(e.courseLinks.length,0);
  assert(!prior.some(p=>p.identitySource===e.identitySource));
 }
});
test('Assam SCERT PET stays canonical with original four exact dates and reviewed aliases; no duplicate family',()=>{
 const prior=readOfficialExamManifests(all.slice(0,14));
 const assam=prior.find(r=>r.slug==='assam-scert-pet');
 assert.deepEqual(assam.events.map(e=>[e.key,e.date,e.endDate??null]),[['apply','2026-05-21','2026-06-10'],['admit','2026-07-05',null],['exam','2026-07-12',null],['result','2026-07-27',null]]);
 assert.equal(assam.additionalSources.length,2);
 assert.equal(row('assam-deled-pet'),undefined);
 assert.equal(Object.hasOwn(expandedExamIssuerBySlug,'assam-deled-pet'),false);
 const result=searchOfficialExamCatalogue(parseOfficialExamFilters({q:'Assam D.El.Ed PET'}));
 assert.equal(result.total,1);assert.equal(result.rows[0].slug,'assam-scert-pet');
});
test('doctoral and education scope; revised notices prevail; cross-edition dates stay out of strict structured calendar',()=>{
 assert.equal(event('lucknow-phd-ret','exam').endDate,'2026-10-25');
 assert.equal(event('shobhit-meerut-phd-entrance','exam').date,'2026-09-12');
 assert.equal(event('dbuu-phd-ret','exam').date,'2027-01-15');
 assert.equal(event('bu-jhansi-phd-entrance','exam').date,'2026-10-25');
 assert.equal(event('nagaland-bed-cet','apply-close').date,'2026-05-29');
 assert.equal(event('nagaland-bed-cet','exam').date,'2026-07-14');
 assert.equal(event('uttarakhand-deled-entrance','exam').date,'2026-11-18');
 assert.equal(event('meghalaya-deled-entrance','exam').date,'2026-07-03');
 assert.equal(event('himachal-deled-cet','exam').date,'2026-05-31');
 const mits=row('mits-doctoral-admission-test');assert.equal(mits.examYear,2026);
 assert.deepEqual(mits.events.map(e=>e.key),['apply','exam','interview']);assert.equal(event(mits.slug,'exam').date,'2026-12-06');
 const bad=structuredClone(latest);bad.exams.find(e=>e.slug===mits.slug).events.push({key:'result',event:'Post-edition result',date:'2027-01-05',sourceUrl:mits.identitySource,tentative:false});
 assert.throws(()=>readOfficialExamManifests([bad]),/outside edition window/);
});
test('new ordinary issuer records reject previously pinned queries and arbitrary credentials',()=>{
 for(const bad of [latest.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',latest.exams[0].identitySource.replace('https://','https://user:pass@')]){
  const copy=structuredClone(latest);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
 }
});
