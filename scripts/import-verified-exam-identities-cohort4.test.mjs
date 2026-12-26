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
const manifests=[1,2,3,4].map(read),fourth=manifests[3],now=new Date('2026-12-27T00:00:00Z'),review={now,cohort:4};
const get=slug=>fourth.exams.find(e=>e.slug===slug);
function fixture(){
 const unique=new Map();
 for(const e of fourth.exams)for(const c of e.courseLinks)if(!unique.has(c.slug))unique.set(c.slug,{_id:new ObjectId(),slug:c.slug,name:c.name,level:c.level,status:'published',isDeleted:false});
 return {courses:[...unique.values()],exams:[],examdates:[]};
}
test('52 new distinct admission identities and 167 source milestones, exact 2026/27 edition scope',()=>{
 const d=validateExamIdentityData(fourth,review);
 assert.equal(d.exams.length,52);assert.equal(d.exams.flatMap(e=>e.events).length,167);assert.equal(d.exams.flatMap(e=>e.courseLinks).length,25);
 assert.equal(d.exams.flatMap(e=>e.institutionReferences).length,40);
 assert.equal(new Set(manifests.flatMap(m=>m.exams.map(e=>e.slug))).size,201);
 assert.equal(d.exams.filter(e=>e.examYear===2027).length,34);assert(!get('pumeet'));
 assert(!get('bv-barch'));assert(!get('bv-march'));assert(!get('bv-bacet'));
 assert.equal(get('bv-jimes').events.length,18);
 assert.equal(get('bv-mevst-mgi').events.length,9);
 assert.equal(get('bv-bumat').courseLinks.length,2);
 assert.equal(get('bv-bmat').courseLinks.length,2);
 assert.equal(get('bv-btechse').courseLinks.length,0);
 assert.equal(get('karnataka-dcet').courseLinks.length,0);
 assert(get('pu-cet-pg').events.every(e=>e.tentative));
 assert.match(get('karnataka-pgcet').purpose,/M.Arch uses PGETA/);
});
test('exact manifest, wrong cohorts, query-bearing links and invented dates rejected',()=>{
 for(const m of manifests.slice(0,3))assert.throws(()=>validateExamIdentityData(m,review));
 for(const change of [x=>x.exams[0].slug='gujcet',x=>x.exams[0].identitySource='https://admissions.puchd.ac.in/?token=secret',x=>x.exams[0].examYear=2027,x=>x.exams[0].purpose='invented',x=>x.exams.push(x.exams[0]),x=>x.exams[0].events[0].date='2026-01-01']){
  const x=structuredClone(fourth);change(x);assert.throws(()=>validateExamIdentityData(x,review));
 }
});
test('four serial cohorts retain independent stable IDs and exact published course associations',()=>{
 let docs=fixture();let plan;
 for(let i=0;i<4;i++){
  plan=planExamIdentities('fixture',manifests[i],docs,{now,cohort:i+1});
  assert.equal(plan.inserts.length,manifests[i].exams.length);
  assert.equal(planHash(plan),planHash(planExamIdentities('fixture',manifests[i],docs,{now,cohort:i+1})));
  docs={...docs,exams:[...docs.exams,...plan.inserts.map(x=>x.exam)],examdates:[...docs.examdates,...plan.inserts.flatMap(x=>x.dates)]};
 }
 assert.equal(summary(plan).courseLinksToInsert,25);assert.equal(summary(plan).eventsToInsert,167);
 assert.equal(new Set(docs.exams.map(x=>String(x._id))).size,201);
 for(const {exam} of plan.inserts){assert(!('applicationFee'in exam));assert(!exam.predictorEnabled);assert(!exam.acceptedByCollegeCount);}
 assert.equal(planExamIdentities('fixture',fourth,docs,review).inserts.length,0);
 const empty=fixture();empty.exams.push({_id:new ObjectId(),slug:'archived',shortName:'KCET',isDeleted:true});
 assert(planExamIdentities('fixture',fourth,empty,review).skipped.some(x=>x.slug==='karnataka-ugcet'));
});
test('exact per-exam source hosts and all 167 issuer dates render in the public evidence adapter',()=>{
 for(const e of fourth.exams){
  const hosts=[...new Set([e.officialWebsite,e.identitySource,...e.additionalSources,...e.events.map(v=>v.sourceUrl)].map(u=>new URL(u).hostname))].sort();
  assert.equal(expandedExamIssuerBySlug[e.slug],e.shortName);assert.deepEqual(expandedExamIssuerHosts[e.shortName],hosts);
  assert(baseExamIssuerSourceUrl(e.shortName,e.officialWebsite,e.identitySource,e.slug),e.slug);
 }
 const p=planExamIdentities('fixture',fourth,fixture(),review);
 for(const row of p.inserts.flatMap(x=>x.dates)){
  const evidence=examDateSource(row);assert(evidence,row.examShortName+' '+row.event);assert.equal(evidence.reviewed,'2026-12-27');assert.equal(evidence.url,new URL(row.sourceUrl).href);
 }
});
