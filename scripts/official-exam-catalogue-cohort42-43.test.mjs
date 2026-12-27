import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as cm from '../src/lib/official-exam-catalogue.ts';
import * as hm from '../src/lib/exam-identity-issuer-hosts.ts';
const {readOfficialExamManifests}=cm.default??cm;
const {expandedExamIssuerHosts,expandedExamIssuerBySlug,exactExamIssuerQueryUrls}=hm.default??hm;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=Array.from({length:43},(_,i)=>manifest(i+1));
const newer=all.slice(41);
const row=slug=>newer.flatMap(m=>m.exams).find(r=>r.slug===slug);
const event=(slug,key)=>row(slug).events.find(e=>e.key===key);
test('exact cumulative 944/954/968 distinct identities and 67 dates, 24 contextual institution references',()=>{
 assert.equal(readOfficialExamManifests(all.slice(0,41)).length,944);
 assert.equal(readOfficialExamManifests(all.slice(0,42)).length,954);
 const records=readOfficialExamManifests(all);assert.equal(records.length,968);
 const prior=readOfficialExamManifests(all.slice(0,41));
 const seen=new Set(prior.map(r=>r.identitySource));
 for(const [n,m,count,dates,refs] of [[42,newer[0],10,40,10],[43,newer[1],14,27,14]]){
  assert.equal(records.filter(e=>e.cohort===n).length,count);
  assert.equal(m.exams.reduce((s,e)=>s+e.events.length,0),dates);
  assert.equal(m.exams.reduce((s,e)=>s+e.institutionReferences.length,0),refs);
  for(const e of m.exams){
   const urls=[e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl),...e.institutionReferences.map(v=>v.sourceUrl)];
   assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
   assert.deepEqual(expandedExamIssuerHosts[e.shortName],[...new Set(urls.map(u=>new URL(u).hostname))].sort());
   assert.equal(urls.some(u=>new URL(u).search),false);
   assert.equal(Object.hasOwn(exactExamIssuerQueryUrls,e.slug),false);assert.equal(e.courseLinks.length,0);
   assert(!seen.has(e.identitySource));seen.add(e.identitySource);
  }
 }
});


test('conservative source groupings and dates with exact aliases and exam scopes',()=>{
 assert.equal(row('gri-pg-diploma-entrance').events.length,0);
 assert(row('bptpia-cet').aliases.includes('BPCCE'));
 assert.equal(event('bptpia-cet','exam').date,'2026-08-03');
 assert.equal(event('igrms-igntu-museology-entrance','exam').date,'2026-07-25');
 assert(row('indus-idat').aliases.includes('Indus-DAT'));
 assert.equal(event('vnsgu-statistics-entrance','exam').date,'2026-06-27T11:30:00+05:30');
 assert.equal(event('bborooah-bbcret','exam').date,'2027-01-22');
 assert.equal(event('gipe-executive-phd-entrance','exam').date,'2026-11-01');
 assert.equal(event('iiser-kolkata-msc-mathematics-entrance','exam').date,'2026-06-12');
 assert.equal(row('astu-ret').examYear,2025);
 assert.equal(event('astu-ret','exam'),undefined);
 assert.equal(event('dtu-mtech-nongate-cbt','exam').date,'2026-07-11');
 assert.equal(event('dtu-mtech-nongate-cbt','application-open').tentative,true);
});
test('new manifests cannot borrow prior literal queries, broaden issuer scope, or reuse retired DPU alias',()=>{
 for(const m of newer){
  for(const bad of [m.exams[0].identitySource+'?FileId=1','https://tmc.gov.in/postmaster/DownloadFile?FileId=1342#page=1',m.exams[0].identitySource.replace('https://','https://user:pass@')]){
   const copy=structuredClone(m);copy.exams[0].identitySource=bad;assert.throws(()=>readOfficialExamManifests([copy]));
  }
  const copy=structuredClone(m);copy.exams[0].aliases.push('dpu-gbsrc-entrance');assert.throws(()=>readOfficialExamManifests([...all.slice(0,41),copy]),/Duplicate exam identity/);
 }
});
