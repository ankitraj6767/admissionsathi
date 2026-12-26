import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ObjectId} from 'mongodb';
import {validateExamIdentityData,planExamIdentities,planHash,summary} from './import-verified-exam-identities.mjs';
import * as issuerModule from '../src/lib/exam-identity-issuer-hosts.ts';
import * as calendarModule from '../src/lib/exam-calendar-display.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=issuerModule.default??issuerModule;
const {examDateSource,baseExamIssuerSourceUrl}=calendarModule.default??calendarModule;
const read=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const first=read(1),second=read(2),third=read(3),now=new Date('2026-12-27T00:00:00Z'),review={now,cohort:3};
const source=slug=>third.exams.find(e=>e.slug===slug);
function fixture(){
 const courses=new Map();
 for(const e of third.exams)for(const c of e.courseLinks)if(!courses.has(c.slug))courses.set(c.slug,{_id:new ObjectId(),slug:c.slug,name:c.name,level:c.level,status:'published',isDeleted:false});
 return {courses:[...courses.values()],exams:[],examdates:[]};
}
test('third reviewed cohort 54 distinct identities, 38 milestones, 22 candidate links, 35 institutional references',()=>{
 const d=validateExamIdentityData(third,review);
 assert.equal(d.exams.length,54);assert.equal(d.exams.flatMap(e=>e.events).length,38);
 assert.equal(d.exams.flatMap(e=>e.courseLinks).length,22);assert.equal(d.exams.flatMap(e=>e.institutionReferences).length,35);
 assert.equal(new Set([...first.exams,...second.exams,...third.exams].map(e=>e.slug)).size,149);
 assert.equal(d.exams.filter(e=>e.examYear===2027).length,16);
 assert.equal(d.exams.filter(e=>e.examYear===2025).length,2);
 assert.match(source('gujcet').purpose,/₹350/);
 assert.equal(source('kerala-bpharm-le').examYear,2026);assert.equal(source('kerala-bpharm-le').events.length,0);
 assert.match(source('kerala-bpharm-le').purpose,/3 January 2027/);
 assert.equal(source('assam-jlee').courseLinks.length,0);assert.equal(source('gujarat-ddcet').courseLinks.length,0);
 assert.match(source('ashoka-assessment').purpose,/not a traditional entrance exam/);
 assert(source('mitid-dat').events.every(e=>e.tentative));
});
test('wrong cohort, arbitrary source edits and query tokens denied',()=>{
 for(const other of [first,second])assert.throws(()=>validateExamIdentityData(other,review));
 for(const change of [x=>x.exams[0].slug='tg-ecet',x=>x.exams[0].identitySource='https://astu.ac.in/?token=secret',x=>x.exams[0].examYear=2027,x=>x.exams[0].purpose='invented',x=>x.exams.push(x.exams[0])]){
  const x=structuredClone(third);change(x);assert.throws(()=>validateExamIdentityData(x,review));
 }
});
test('deterministic stable ids, prior cohort preservation, exact course association and no overstated published facts',()=>{
 const docs=fixture(),p1=planExamIdentities('fixture',first,docs,{now,cohort:1});
 const prior1={...docs,exams:p1.inserts.map(x=>x.exam),examdates:p1.inserts.flatMap(x=>x.dates)};
 const p2=planExamIdentities('fixture',second,prior1,{now,cohort:2});
 const prior2={...docs,exams:[...prior1.exams,...p2.inserts.map(x=>x.exam)],examdates:[...prior1.examdates,...p2.inserts.flatMap(x=>x.dates)]};
 const p3=planExamIdentities('fixture',third,prior2,review);
 assert.equal(summary(p3).identitiesToInsert,54);assert.equal(summary(p3).eventsToInsert,38);
 assert.equal(summary(p3).courseLinksToInsert,22);assert.equal(new Set([...prior2.exams,...p3.inserts.map(x=>x.exam)].map(x=>String(x._id))).size,149);
 assert.equal(planHash(p3),planHash(planExamIdentities('fixture',third,prior2,review)));
 for(const {exam} of p3.inserts){assert(!('applicationFee'in exam));assert(!('examDateFrom'in exam));assert(!exam.predictorEnabled);assert(!exam.acceptedByCollegeCount);}
 const p4=planExamIdentities('fixture',third,{...docs,exams:[...prior2.exams,...p3.inserts.map(x=>x.exam)],examdates:[...prior2.examdates,...p3.inserts.flatMap(x=>x.dates)]},review);
 assert.equal(p4.inserts.length,0);assert.equal(p4.skipped.length,54);
 prior2.exams.push({_id:new ObjectId(),slug:'archived-gujcet',shortName:'GUJCET',isDeleted:true});
 assert(planExamIdentities('fixture',third,prior2,review).skipped.some(x=>x.slug==='gujcet'));
});
test('exact issuer map and all calendar rows pass public evidence rendering',()=>{
 for(const e of third.exams){
  const hosts=[...new Set([e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)].map(u=>new URL(u).hostname))].sort();
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],hosts);
  assert(baseExamIssuerSourceUrl(e.shortName,e.officialWebsite,e.identitySource,e.slug),e.slug);
 }
 const p=planExamIdentities('fixture',third,fixture(),review);
 for(const row of p.inserts.flatMap(x=>x.dates)){
  const evidence=examDateSource(row);assert(evidence,row.examShortName+' '+row.event);
  assert.equal(evidence.reviewed,'2026-12-27');assert.equal(evidence.url,new URL(row.sourceUrl).href);
 }
});
