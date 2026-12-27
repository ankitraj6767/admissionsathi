import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=catalogueModule.default??catalogueModule;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hostsModule.default??hostsModule;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const cohort=manifest(29);
const row=slug=>cohort.exams.find(e=>e.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('13 doctoral families, 35 source dates and no canonical relation guesses; exact cumulative 804-family identity set',()=>{
 const rows=readOfficialExamManifests(Array.from({length:29},(_,i)=>manifest(i+1)));
 assert.equal(rows.length,804);
 assert.equal(rows.filter(e=>e.cohort===29).length,13);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.events.length,0),35);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.institutionReferences.length,0),13);
 for(const e of cohort.exams){
  assert.equal(e.courseLinks.length,0);
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.equal(urls.some(u=>new URL(u).search),false);
  assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);
 }
});
test('doctoral source identity is not split by subject, phase or programme; unconfirmed exam dates omitted',()=>{
 assert.equal(event('kerala-university-phd-gat','exam').date,'2026-10-24');
 assert.equal(event('mangalore-phd-entrance','exam-mathematics').date,'2026-08-31T10:30:00+05:30');
 assert.equal(event('mangalore-phd-entrance','exam-economics').date,'2026-09-02T10:30:00+05:30');
 assert.equal(event('hits-phd-entrance','exam-phase1').date,'2026-12-02');
 assert.equal(event('hits-phd-entrance','exam-phase2').date,'2026-12-21');
 assert.equal(row('nagaon-nuret').examYear,2027);
 assert.equal(event('nagaon-nuret','application-deadline').date,'2026-11-25');
 for(const slug of ['nagaon-nuret','kannur-phd-entrance'])assert(!row(slug).events.some(e=>e.key==='exam'));
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'NURET'})).rows[0].slug,'nagaon-nuret');
});
test('new doctoral rows cannot borrow previous literal query exceptions or arbitrary issuer hosts',()=>{
 for(const bad of ['https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1','https://pgimer.edu.in/PGIMER_PORTAL/PGIMERPORTAL/GlobalPages/JSP/seerecone.jsp?id=ev6877&tableid=1',cohort.exams[0].identitySource+'?FileId=1342',cohort.exams[0].identitySource.replace('https://','https://user:pass@')]){
  const copy=structuredClone(cohort);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
 }
});
