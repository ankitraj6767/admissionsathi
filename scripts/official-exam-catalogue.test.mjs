import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as lib from '../src/lib/official-exam-catalogue.ts';
const {readOfficialExamManifests,OFFICIAL_EXAM_COUNTS,OFFICIAL_EXAM_PAGE_SIZE,parseOfficialExamFilters,searchOfficialExamCatalogue,officialExamPageHref,examEditionLabel,formatOfficialExamDate}=lib.default??lib;
const manifest=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const all=[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46].map(manifest);
test('counts distinguish distinct exam family, milestone, course associations and contextual institutions',()=>{
 assert.deepEqual(OFFICIAL_EXAM_COUNTS,{identities:1003,events:1939,courseCandidates:294,institutionReferences:838,reviewedOn:'2026-12-28'});
 const rows=readOfficialExamManifests(all);
 assert.equal(rows.length,1003);
 assert.equal(new Set(rows.map(e=>e.slug)).size,1003);
 assert.equal(rows.find(e=>e.slug==='bv-jimes').events.length,18);
 assert.equal(rows.find(e=>e.slug==='kerala-bpharm-le').events.length,0);
});
test('fail closed on modified/unapproved source host, credential/query URL, duplicate identity and invalid dates',()=>{
 for(const alter of [
  m=>m.exams[0].identitySource='https://evil.example.com/',
  m=>m.exams[0].identitySource='https://cetcell.mahacet.org/?token=private',
  m=>m.exams[0].identitySource='https://user:pass@cetcell.mahacet.org/',
  m=>m.exams.push(m.exams[0]),
  m=>m.exams.find(e=>e.events.length).events[0].date='2026-02-30',
  m=>m.exams.find(e=>e.events.length).events[0].date='2028-01-01',
 ]){
   const bad=structuredClone(all[0]);alter(bad);
   assert.throws(()=>readOfficialExamManifests([bad]));
 }
 assert.throws(()=>readOfficialExamManifests([all[0],all[0]]));
});
test('one bounded 24-row server slice and pagination covers every identity without duplicates',()=>{
 const result=searchOfficialExamCatalogue(parseOfficialExamFilters({}));
 assert.equal(result.rows.length,OFFICIAL_EXAM_PAGE_SIZE);assert.equal(result.total,1003);assert.equal(result.start,1);assert.equal(result.end,24);
 const pages=Array.from({length:result.pageCount},(_,i)=>searchOfficialExamCatalogue(parseOfficialExamFilters({page:String(i+1)})));
 const allSlugs=pages.flatMap(r=>r.rows.map(e=>e.slug));
 assert.equal(allSlugs.length,1003);assert.equal(new Set(allSlugs).size,1003);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({page:'9999'})).page,result.pageCount);
});
test('exact filters, aliases and issuer matching; unsafe URL/search state discarded',()=>{
 const f=parseOfficialExamFilters({q:'  KCET  ',level:'State',category:'Engineering',year:'2026',page:'2'});
 const result=searchOfficialExamCatalogue(f);
 assert.equal(result.total,1);assert.equal(result.rows[0].slug,'karnataka-ugcet');
 assert.equal(result.page,1);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'Panjab University'})).total,10);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'Bharati Vidyapeeth'})).total,32);
 assert.equal(searchOfficialExamCatalogue(parseOfficialExamFilters({q:'not-an-exam-record'})).total,0);
 assert.deepEqual(parseOfficialExamFilters({q:'x@example.test',level:['State'],category:'Fake',year:'9999',page:'1e2'}),{q:'',level:'',category:'',year:'',page:1});
 assert.equal(parseOfficialExamFilters({q:'x'.repeat(81)}).q,'');
 assert.equal(parseOfficialExamFilters({q:'https://example.com'}).q,'');
 assert.equal(officialExamPageHref(f,2),'/official-exam-catalogue?q=KCET&level=State&category=Engineering&year=2026&page=2');
});
test('historical vs issuer-listed date labels, date-only rows never gain artificial time',()=>{
 const rows=readOfficialExamManifests(all);
 const now=new Date('2026-12-27T00:00:00Z');
 assert.equal(examEditionLabel(rows.find(e=>e.slug==='cg-pre-bed'),now),'Historical edition');
 assert.equal(examEditionLabel(rows.find(e=>e.slug==='tancet'),now),'Issuer-listed edition'); // no exam date in reviewed TANCET row
 assert.equal(examEditionLabel(rows.find(e=>e.slug==='gujcet'),now),'Issuer-listed edition');
 assert.equal(examEditionLabel(rows.find(e=>e.slug==='karnataka-ugcet'),now),'Historical notice');
 const a=formatOfficialExamDate('2027-05-01');assert(!a.includes('IST'));
 assert(formatOfficialExamDate('2027-05-01T17:30:00+05:30').includes('IST'));
});
