import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=catalogueModule.default??catalogueModule;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=hostsModule.default??hostsModule;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const cohort=manifest(22);
test('17 distinct entrance families and strict issuer source pins across 22 cohorts',()=>{
 const rows=readOfficialExamManifests(Array.from({length:22},(_,i)=>manifest(i+1)));
 assert.equal(rows.length,682);
 assert.equal(rows.filter(e=>e.cohort===22).length,17);
 assert.equal(cohort.exams.filter(e=>e.examYear===2026).length,16);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.events.length,0),53);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.courseLinks.length,0),0);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.institutionReferences.length,0),19);
 for(const e of cohort.exams){
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
 }
});
test('preserves actual source dates and does not count slots or conditional rounds separately',()=>{
 const row=slug=>cohort.exams.find(e=>e.slug===slug);
 const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
 assert.notEqual(row('uttarakhand-state-llb-entrance').identitySource,row('uttarakhand-state-llm-entrance').identitySource);
 assert.equal(event('uttarakhand-state-llb-entrance','exam').date,'2026-10-04');
 assert.equal(event('uttarakhand-state-llm-entrance','exam').date,'2026-10-04');
 assert.equal(event('braou-mba-et','exam').date,'2026-08-23T11:00:00+05:30');
 assert.equal(event('pu-cdoe-mba-entrance','exam').date,'2026-07-19T10:00:00+05:30');
 assert.equal(event('patna-university-ug-entrance','exam').endDate,'2026-06-24');
 assert.equal(row('cip-entrance').examYear,2025);
 assert(row('gkv-mba-entrance').events.every(e=>e.tentative));
 for(const slug of ['msub-admission-entrance','vksu-pg-entrance','vksu-mba-entrance','mzu-mzuet']) assert(!row(slug).events.some(e=>e.key==='exam'));
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'BRAOU MBA/HHCM ET',year:'2026'})).rows[0].slug,'braou-mba-et');
});
test('rejects reused identity and source URLs other than the exact issuer',()=>{
 for(const change of [m=>m.exams.push(m.exams[0]),m=>m.exams[0].identitySource='https://www.ssju.ac.in/?x=1',m=>m.exams[0].identitySource='https://example.org/']){
  const d=structuredClone(cohort);change(d);assert.throws(()=>readOfficialExamManifests([d]));
 }
});
