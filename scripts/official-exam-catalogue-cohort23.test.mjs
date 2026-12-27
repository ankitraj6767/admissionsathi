import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=catalogueModule.default??catalogueModule;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hostsModule.default??hostsModule;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const cohort=manifest(23);
test('22 new exact health-sciences entrance families, 62 milestones and no inferred canonical links',()=>{
 const rows=readOfficialExamManifests(Array.from({length:23},(_,i)=>manifest(i+1)));
 assert.equal(rows.length,704);
 assert.equal(rows.filter(e=>e.cohort===23).length,22);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.events.length,0),62);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.courseLinks.length,0),0);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.institutionReferences.length,0),22);
 for(const e of cohort.exams){
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.deepEqual(exactExamIssuerQueryUrls[e.slug]??[],[...new Set(urls.filter(u=>new URL(u).search))].sort());
 }
});
test('combined pathways, exact exam dates, separate historical sessions and unknown dates remain explicit',()=>{
 const row=slug=>cohort.exams.find(e=>e.slug===slug);
 const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
 assert.equal(event('pgimer-bsc-nursing-entrance','exam').date,'2026-07-24');
 assert.equal(event('rims-imphal-msc-nursing-entrance','exam').date,'2026-07-19');
 assert.equal(event('aiish-msc-audiology-entrance','exam').date,'2025-05-28');
 assert.equal(event('aiish-msc-slp-entrance','exam').date,'2025-05-28');
 assert.equal(event('aiims-phd-entrance','exam').date,'2026-11-21');
 assert(row('aiims-fellowship-entrance').events.every(e=>e.tentative));
 for(const slug of ['pgimer-bsc-allied-bph-entrance','kgmu-mhpe-entrance','kgmu-mha-entrance','kgmu-phd-entrance']) assert(!row(slug).events.some(e=>e.key==='exam'));
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'PGIMER B.Sc Nursing Entrance'})).rows[0].slug,'pgimer-bsc-nursing-entrance');
});
test('literal per-family queries permit exact issuer notices only, reject modified keys values tokens duplicates cross-family and credentials',()=>{
 const s=cohort.exams[0].identitySource;
 for(const bad of [s.replace('ev6877','ev6771'),s.replace('tableid=1','tableid=2'),s.replace('tableid','table'),s+'&token=private',s+'&id=ev6877',s.replace('id=ev6877&tableid=1','tableid=1&id=ev6877'),s.replace('https://','http://'),s.replace('https://','https://user:secret@'),s.replace('https://','https://evil.'),s+'#page=1']){
   const copy=structuredClone(cohort);copy.exams[0].identitySource=bad;
   assert.throws(()=>readOfficialExamManifests([copy]));
 }
 const copy=structuredClone(cohort); copy.exams.push(copy.exams[0]);assert.throws(()=>readOfficialExamManifests([copy]));
 const ordinary=structuredClone(manifest(1));ordinary.exams[0].identitySource+='?id=ev6877&tableid=1';assert.throws(()=>readOfficialExamManifests([ordinary]));
});
