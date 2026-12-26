import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import { validateExamIdentityData, planExamIdentities, summary, planHash } from './import-verified-exam-identities.mjs';
import * as issuerModule from '../src/lib/exam-identity-issuer-hosts.ts';
import * as calendarModule from '../src/lib/exam-calendar-display.ts';
const {expandedExamIssuerHosts,expandedExamIssuerBySlug}=issuerModule.default??issuerModule;
const {examDateSource,baseExamIssuerSourceUrl}=calendarModule.default??calendarModule;
const read=n=>JSON.parse(readFileSync(new URL('../data/verified/exam-identities-cohort-'+n+'.json',import.meta.url),'utf8'));
const source=read(2),first=read(1);
const now=new Date('2026-12-27T00:00:00Z'),review={now,cohort:2};
function fixture(){
 const courseMap=new Map();
 for(const row of [...first.exams,...source.exams])for(const c of row.courseLinks)
  if(!courseMap.has(c.slug))courseMap.set(c.slug,{_id:new ObjectId(),slug:c.slug,name:c.name,level:c.level,status:'published',isDeleted:false});
 return {exams:[],examdates:[],courses:[...courseMap.values()]};
}
test('46 distinct identities, separate calendar events and contextual relationships',()=>{
 const data=validateExamIdentityData(source,review);
 assert.equal(data.exams.length,46);
 assert.equal(data.exams.filter(x=>x.examYear===2027).length,14);
 assert.equal(data.exams.reduce((n,r)=>n+r.events.length,0),40);
 assert.equal(data.exams.reduce((n,r)=>n+r.courseLinks.length,0),25);
 assert.equal(data.exams.reduce((n,r)=>n+r.institutionReferences.length,0),18);
 assert.equal(new Set([...first.exams,...source.exams].map(x=>x.slug)).size,95);
 assert.equal(data.exams.find(x=>x.slug==='snap').examYear,2026);
 assert.equal(data.exams.find(x=>x.slug==='tg-lawcet').events.length,1);
 assert.equal(data.exams.find(x=>x.slug==='kiitee').events.find(x=>x.key==='phase-1').tentative,true);
 assert.equal(data.exams.find(x=>x.slug==='nest').events.length,0);
 assert.equal(data.exams.find(x=>x.slug==='tg-ecet').courseLinks.length,0);
});
test('cohort selection is exact; wrong cohort, edited source and unsafe URL rejected',()=>{
 assert.throws(()=>validateExamIdentityData(source,{now,cohort:1}));
 assert.throws(()=>validateExamIdentityData(first,review));
 assert.throws(()=>validateExamIdentityData(source,{now,cohort:3}));
 const modified=structuredClone(source);
 modified.exams[0].officialWebsite='https://eapcet.tgche.ac.in/?private=secret';
 assert.throws(()=>validateExamIdentityData(modified,review));
 modified.exams[0].officialWebsite='https://eapcet.tgche.ac.in/';
 modified.exams[0].purpose='Altered';
 assert.throws(()=>validateExamIdentityData(modified,review));
});
test('serial cohort imports preserve independent IDs, archived aliases, and deterministic reruns',()=>{
 const docs=fixture(),p1=planExamIdentities('fixture',first,docs,{now});
 const staged={...docs,exams:p1.inserts.map(x=>x.exam),examdates:p1.inserts.flatMap(x=>x.dates)};
 const p2=planExamIdentities('fixture',source,staged,review);
 const s=summary(p2);
 assert.equal(s.identitiesToInsert,46);assert.equal(s.eventsToInsert,40);assert.equal(s.courseLinksToInsert,25);
 assert.equal(new Set([...p1.inserts,...p2.inserts].map(x=>String(x.exam._id))).size,95);
 assert.equal(planHash(p2),planHash(planExamIdentities('fixture',source,staged,review)));
 staged.exams.push({_id:new ObjectId(),slug:'old-ts-icet',shortName:'TS ICET',isDeleted:true});
 const collision=planExamIdentities('fixture',source,staged,review);
 assert(collision.skipped.some(x=>x.slug==='tg-icet'));
 const again=planExamIdentities('fixture',source,{...docs,exams:[...staged.exams,...p2.inserts.map(x=>x.exam)],examdates:[...staged.examdates,...p2.inserts.flatMap(x=>x.dates)]},review);
 assert.equal(again.inserts.length,0);
 assert(!p2.inserts.some(x=>x.exam.acceptedByCollegeCount||x.exam.predictorEnabled));
});
test('public renderer recognizes exact reviewed issuer hosts and evidence only',()=>{
 const plan=planExamIdentities('fixture',source,fixture(),review);
 for(const e of source.exams){
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);
  const expected=[...new Set([e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(x=>x.sourceUrl)].map(u=>new URL(u).hostname))].sort();
  assert.deepEqual(expandedExamIssuerHosts[e.shortName],expected);
  assert(baseExamIssuerSourceUrl(e.shortName,e.officialWebsite,e.identitySource,e.slug));
 }
 for(const row of plan.inserts.flatMap(x=>x.dates)){
  const evidence=examDateSource(row);assert(evidence,row.examShortName+' '+row.event);
  assert.equal(evidence.reviewed,'2026-12-27');
  assert.equal(evidence.url,new URL(row.sourceUrl).href);
 }
});
