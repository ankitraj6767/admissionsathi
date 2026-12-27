import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as catalogueModule from '../src/lib/official-exam-catalogue.ts';
import * as hostsModule from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests,searchOfficialExamCatalogue,parseOfficialExamFilters}=catalogueModule.default??catalogueModule;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hostsModule.default??hostsModule;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const cohort=manifest(24);
const row=slug=>cohort.exams.find(e=>e.slug===slug);
test('16 distinct nonmedical families on exact cumulative cohort23; 13 dated milestones and zero speculative canonical links',()=>{
 const baseline=Array.from({length:23},(_,i)=>manifest(i+1));
 const rows=readOfficialExamManifests([...baseline,cohort]);
 assert.equal(rows.length,720);
 assert.equal(rows.filter(e=>e.cohort===24).length,16);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.events.length,0),13);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.courseLinks.length,0),0);
 assert.equal(cohort.exams.reduce((n,e)=>n+e.institutionReferences.length,0),16);
 for(const e of cohort.exams){
  assert(!['Medical','Pharmacy','Nursing'].includes(e.category));
  const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)];
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
  assert.equal(urls.some(u=>new URL(u).search),false);
  assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);
 }
});
test('distinct Woxsen instruments, schedule scope, provisional dates and absence of unsupported dates',()=>{
 const tests=cohort.exams.filter(e=>e.conductingBody==='Woxsen University');
 assert.equal(tests.length,4);
 assert.equal(new Set(tests.map(e=>e.slug)).size,4);
 assert(tests.every(e=>e.examYear===2026&&e.events.length===0));
 assert.equal(row('iilm-eee').events[0].date,'2026-08-10');
 assert.equal(row('iilm-dat').examYear,2027);
 assert.equal(row('iilm-dat').events.length,0);
 const iimu=row('iim-udaipur-iimu-test');
 assert.equal(iimu.examYear,2027);
 assert.equal(iimu.events.find(e=>e.key==='exam').date,'2026-12-27');
 assert(iimu.events.every(e=>e.tentative));
 assert.equal(iimu.events.length,9);
 const emat=row('iim-kashipur-emat');
 assert.equal(emat.events.find(e=>e.key==='exam').date,'2027-01-16');
 assert.equal(emat.events.find(e=>e.key==='interview').date,'2027-01-17');
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'Woxsen University'})).total,4);
});
test('ordinary cohort24 URLs remain strictly query-free and reject cross-family issuer swaps or invented linked data',()=>{
 for(const bad of [
  cohort.exams[0].identitySource+'?id=ev6877&tableid=1',
  'https://pgimer.edu.in/PGIMER_PORTAL/PGIMERPORTAL/GlobalPages/JSP/seerecone.jsp?id=ev6877&tableid=1',
  'https://user:pass@woxsen.edu.in/admissions/eligibilty',
  'https://iimkashipur.ac.in/academics/executive-mba/eligibility',
 ]){
  const copy=structuredClone(cohort);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
 }
 const copy=structuredClone(cohort);
 copy.exams[0].institutionReferences[0].sourceUrl='https://woxsen.edu.in/unpinned';
 assert.throws(()=>readOfficialExamManifests([copy]));
});
