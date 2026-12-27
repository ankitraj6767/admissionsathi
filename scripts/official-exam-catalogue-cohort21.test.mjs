import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=catalogueModule.default??catalogueModule;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const cohort=manifest(21);
test('17 genuine examination families, exact issuer scope, and global uniqueness through cohort 21',()=>{
 const rows=readOfficialExamManifests(Array.from({length:21},(_,i)=>manifest(i+1)));
 assert.equal(rows.length,665);
 assert.equal(rows.filter(e=>e.cohort===21).length,17);
 assert.equal(cohort.exams.filter(e=>e.examYear===2027).length,10);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.events.length,0),42);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.courseLinks.length,0),0);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.institutionReferences.length,0),17);
 for(const e of cohort.exams){
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
 }
});
test('literal source dates, revisions, scope and no guessed exam-day dates',()=>{
 const row=slug=>cohort.exams.find(e=>e.slug===slug);
 const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
 assert.equal(event('du-fyug-phd-entrance','exam').date,'2026-11-21');
 assert.equal(event('tripura-university-ret','exam').date,'2026-12-06T11:00:00+05:30');
 assert.equal(event('cmru-phd-entrance','exam').date,'2027-01-23');
 assert.equal(event('kokrajhar-phd-entrance','exam').date,'2027-01-25');
 assert.equal(event('tezpur-tuee','exam').endDate,'2026-06-07');
 assert.equal(event('nehu-phd-entrance','exam-biotechnology').date,'2026-12-08T10:00:00+05:30');
 assert.equal(event('sju-phd-entrance','exam-english').date,'2026-12-06T12:00:00+05:30');
 assert.equal(row('biu-phd-entrance').events.length,1);
 assert(!row('psou-phd-entrance').events.some(e=>e.key==='exam'));
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'Kokrajhar PhD Entrance',year:'2027'})).rows[0].slug,'kokrajhar-phd-entrance');
});
test('rejects duplicate identity and unapproved source query',()=>{
 for(const change of [m=>m.exams.push(m.exams[0]),m=>m.exams[0].identitySource='https://www.tezu.ernet.in/?x=1',m=>m.exams[0].identitySource='https://example.org/']){
  const d=structuredClone(cohort);change(d);assert.throws(()=>readOfficialExamManifests([d]));
 }
});
