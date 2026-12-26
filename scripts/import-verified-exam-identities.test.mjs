import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BSON, ObjectId } from 'mongodb';
import { validateExamIdentityData, officialDate, planExamIdentities, planHash, summary } from './import-verified-exam-identities.mjs';
import * as issuerModule from '../src/lib/exam-identity-issuer-hosts.ts';
import * as calendarModule from '../src/lib/exam-calendar-display.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=issuerModule.default??issuerModule;
const {examDateSource,examDateRange,baseExamIssuerSourceUrl}=calendarModule.default??calendarModule;
const source=JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-1.json',import.meta.url),'utf8'));
const review={now:new Date('2026-12-27T00:00:00Z')};
function fixture(){
 const courseMap=new Map();
 for(const row of source.exams)for(const c of row.courseLinks)
  if(!courseMap.has(c.slug))courseMap.set(c.slug,{_id:new ObjectId(),slug:c.slug,name:c.name,level:c.level,status:'published',isDeleted:false});
 return {exams:[],examdates:[],courses:[...courseMap.values()]};
}
test('49 distinct issuer-reviewed identities, 63 separately counted events and 33 course route references',()=>{
 const d=validateExamIdentityData(source,review);
 assert.equal(d.exams.length,49);assert.equal(new Set(d.exams.map(e=>e.slug)).size,49);
 assert.equal(d.exams.reduce((n,e)=>n+e.events.length,0),63);
 assert.equal(d.exams.reduce((n,e)=>n+e.courseLinks.length,0),33);
 assert.equal(d.exams.filter(e=>e.examYear===2027).length,8);
 assert.equal(d.exams.find(e=>e.slug==='mah-bhmct-bca-bba-bms-bbm-cet').courseLinks.length,2);
 assert.equal(d.exams.find(e=>e.slug==='jemas-pg').events.length,0);
 assert.equal(d.exams.find(e=>e.slug==='pubdet').examYear,2025);
 assert.equal(d.exams.find(e=>e.slug==='viteee').events[0].tentative,true);
 assert.equal(d.exams.find(e=>e.slug==='cmat').events.find(e=>e.key==='late').endDate,'2026-12-28T23:50:00+05:30');
 assert.equal(d.exams.find(e=>e.slug==='cuet-pg').events.length,6);
 const niftee=d.exams.find(e=>e.slug==='niftee');
 assert.equal(niftee.events.length,14);
 assert.equal(niftee.events.find(e=>e.key==='international-apply').endDate,'2027-03-31T23:50:00+05:30');
 assert.equal(niftee.events.find(e=>e.key==='exam-shift-2').date,'2027-01-10T15:00:00+05:30');
 assert.equal(niftee.events.find(e=>e.key==='city-intimation').date,'2026-12-21');
});
test('modified data and future review never pass the exact reviewed evidence gate',()=>{
 for(const modify of [
  x=>x.exams[0].name='Altered',
  x=>x.exams[0].officialWebsite='https://cetcell.mahacet.org.example.com/',
  x=>x.exams[0].officialWebsite='https://cetcell.mahacet.org/?token=private',
  x=>x.exams.push(x.exams[0]),
  x=>x.exams[0].examYear=2027,
 ]){
  const changed=structuredClone(source);modify(changed);assert.throws(()=>validateExamIdentityData(changed,review));
 }
 assert.throws(()=>validateExamIdentityData(source,{now:new Date('2026-12-25T00:00:00Z')}),/future/);
 assert.throws(()=>officialDate('2026-02-30'),/Invalid/);
 assert.throws(()=>officialDate('2026-10-01T23:59:00Z'),/precision/);
 assert.throws(()=>officialDate('2026-10-01T24:00:00+05:30'),/Invalid/);
});
test('pure planner inserts only exact source records, links exact published courses, no legacy date or fee assumptions',()=>{
 const docs=fixture(),before=BSON.EJSON.stringify(docs,{relaxed:false});
 const plan=planExamIdentities('fixture',source,docs,review),result=summary(plan);
 assert.equal(result.identitiesToInsert,49);assert.equal(result.eventsToInsert,63);assert.equal(result.courseLinksToInsert,33);
 assert.equal(plan.deferredCourseLinks.length,0);assert.deepEqual(plan.skipped,[]);
 assert.equal(BSON.EJSON.stringify(docs,{relaxed:false}),before);
 assert.equal(planHash(plan),planHash(planExamIdentities('fixture',source,docs,review)));
 for(const {exam,dates} of plan.inserts){
  assert.equal(exam.status,'published');assert.equal(exam.predictorEnabled,false);assert.equal(exam.acceptedByCollegeCount,0);
  assert(!('applicationFee'in exam));assert(!('examDateFrom'in exam));assert(!('registrationEnd'in exam));assert(!('totalApplicants'in exam));
  assert.match(exam.overviewHtml,/Official sources reviewed 2026-12-27/);
  for(const date of dates){
   assert.equal(String(date.exam),String(exam._id));assert.equal(date.examYear,exam.examYear);assert.equal(date.examShortName,exam.shortName);
   assert.equal(date.status,'active');assert(date.sourceUrl.startsWith('https://'));
  }
 }
 const again=planExamIdentities('fixture',source,{...docs,exams:plan.inserts.map(x=>x.exam),examdates:plan.inserts.flatMap(x=>x.dates)},review);
 assert.equal(again.inserts.length,0);assert.equal(again.skipped.length,49);
});
test('preserves conflicting and even archived exam identities, aliases, and orphan events',()=>{
 const docs=fixture();const p=planExamIdentities('fixture',source,docs,review);
 docs.exams.push({_id:new ObjectId(),slug:'curated-mah-design',shortName:'MAH B.Design CET',status:'archived',isDeleted:true});
 docs.exams.push({_id:new ObjectId(),slug:'other',shortName:'Other',slugHistory:[{slug:'wbjee'}]});
 docs.examdates.push({_id:new ObjectId(),exam:p.inserts.find(x=>x.exam.slug==='viteee').exam._id});
 const result=planExamIdentities('fixture',source,docs,review);
 assert.deepEqual(result.skipped.map(x=>x.slug).sort(),['mah-b-design-cet','viteee','wbjee']);
 assert.equal(result.inserts.length,46);
 assert.notEqual(planHash(result),planHash(p));
});
test('no link on ambiguous unverified, edited, unpublished or demo-marked course',()=>{
 const docs=fixture();const p=planExamIdentities('fixture',source,docs,review);
 docs.courses.find(c=>c.slug==='mba').overviewHtml='Demonstration data';
 docs.courses.find(c=>c.slug==='mca').status='draft';
 docs.courses.find(c=>c.slug==='bba').name='Edited label';
 const c=docs.courses.find(c=>c.slug==='llb');docs.courses.push({...c,_id:new ObjectId()});
 const r=planExamIdentities('fixture',source,docs,review);
 assert(r.deferredCourseLinks.some(x=>x.course==='mba'));assert(r.deferredCourseLinks.some(x=>x.course==='mca'));assert(r.deferredCourseLinks.some(x=>x.course==='bba'));assert(r.deferredCourseLinks.some(x=>x.course==='llb'));
 assert.equal(r.inserts.length,p.inserts.length);assert.notEqual(planHash(p),planHash(r));
 assert.equal(r.inserts.find(x=>x.exam.slug==='cmat').exam.relatedCourses.length,0);
});
test('small issuer adapter exactly matches the reviewed source-host associations; real renderer verifies every date',()=>{
 const docs=fixture(),p=planExamIdentities('fixture',source,docs,review);
 for(const e of source.exams){
  if(e.slug!=='cuet-pg'){
   assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
   const expected=[...new Set([e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(x=>x.sourceUrl)].map(u=>new URL(u).hostname))].sort();
   assert.deepEqual(expandedExamIssuerHosts[e.shortName],expected);
  }
  assert(baseExamIssuerSourceUrl(e.shortName,e.officialWebsite,e.identitySource,e.slug));
 }
 for(const x of p.inserts)for(const row of x.dates){
  const evidence=examDateSource(row);
  assert(evidence,'Expected cited event evidence: '+x.exam.slug+' / '+row.event);
  assert.equal(evidence.reviewed,source.reviewedOn);
  assert.equal(evidence.url,new URL(row.sourceUrl).href);
 }
 const late=p.inserts.find(x=>x.exam.slug==='cmat').dates.find(d=>d.event==='Late application window');
 assert.match(examDateRange(late),/11:50\s*pm IST/i);
 assert.equal(examDateSource({...late,sourceUrl:'https://nta.ac.in.evil.example/notice'}),null);
 assert.equal(examDateSource({...late,sourceRetrievedAt:undefined}),null);
 assert.equal(examDateSource({...late,examShortName:'WBJEE'}),null);
});
