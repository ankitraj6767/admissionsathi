import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BSON, ObjectId } from 'mongodb';
import { validateAssociationData, planExamAssociations, digestExamAssociationPlan, backupExamAssociationSnapshot } from './import-verified-programme-exams.mjs';
const data=JSON.parse(readFileSync(new URL('../data/verified/programme-exam-associations-1.json',import.meta.url),'utf8'));
const id=()=>new ObjectId();
function fixture(){
 const docs={colleges:[],collegecourses:[],courses:[],exams:data.examIdentities.map(e=>({_id:id(),name:e.name,shortName:e.shortName,slug:e.slug,officialWebsite:e.officialWebsite,conductingBody:e.conductingBody,examYear:e.catalogExamYear,status:'published',isDeleted:false,acceptedByCollegeCount:123}))};
 for(const row of data.associations){
  let c=docs.colleges.find(c=>c.name===row.institutionName&&c.cityName===row.city);
  if(!c){c={_id:id(),name:row.institutionName,slug:row.sourceId.toLowerCase(),cityName:row.city,stateName:row.state,status:'published',isDeleted:false,contact:{website:row.officialWebsite},dataSourceNote:'Identity reviewed ('+row.sourceId+'): '+row.rankingSource+'. Other data unverified.',courses:[],examsAccepted:[],viewCount:1};docs.colleges.push(c);}
  let course=docs.courses.find(c=>c.slug===row.canonicalCourseSlug);
  if(!course){course={_id:id(),name:row.canonicalCourseName,slug:row.canonicalCourseSlug,status:'published',isDeleted:false,level:row.canonicalLevel,durationMonths:row.durationMonths,studyModes:['Full Time']};docs.courses.push(course);}
  c.courses.push(course._id);
  docs.collegecourses.push({_id:id(),college:c._id,collegeName:c.name,collegeSlug:c.slug,course:course._id,courseName:row.programmeName,status:'active',level:row.canonicalLevel,durationMonths:row.durationMonths,...(row.studyMode?{studyMode:'Full Time'}:{}),provenance:{sourceId:row.sourceId,programmeSourceUrl:row.programmeSourceUrl,admissionsUrl:row.admissionsUrl,retrievedOn:row.programmeReviewedOn},examsAccepted:[],annualFee:555,admissionOpen:undefined});
 }
 return docs;
}
function applyMock(docs,plan){
 for(const [k,updates] of [['collegecourses',plan.relations],['colleges',plan.colleges]])for(const p of updates)docs[k].find(x=>String(x._id)===String(p.id)).examsAccepted=p.after;
}
test('37 source-reviewed associations; exact family, paper and cycle guard',()=>{
 assert.equal(validateAssociationData(data).associations.length,37);assert.equal(data.examIdentities.length,6);
 assert.equal(new Set(data.associations.map(r=>r.sourceId)).size,20);
 assert(data.associations.filter(r=>r.examSlug==='cat').every(r=>r.examEdition===2026&&r.admissionCycle==='2027-29'));
 assert(data.associations.filter(r=>r.examSlug==='neet-ug').every(r=>r.examEdition===null&&r.admissionCycle===null));
 assert(!data.associations.some(r=>r.examSlug==='neet-pg'||r.examSlug==='jee-main'&&r.institutionName.includes('Indian Institute of Technology')));
 const forged=structuredClone(data);forged.associations[0].issuerRouteSourceUrl='https://jeeadv.ac.in/unused';assert.throws(()=>validateAssociationData(forged),/reviewed/);
 const wrong=structuredClone(data);wrong.associations.find(r=>r.examSlug==='cat').examEdition=2027;assert.throws(()=>validateAssociationData(wrong),/reviewed/);
});
test('all 37 approved exact programme associations and 20 deduplicated institution refs; no scalar updates',()=>{
 const docs=fixture(),before=BSON.EJSON.stringify(docs,{relaxed:false}),plan=planExamAssociations(data,docs);
 assert.equal(plan.relations.length,37);assert.equal(plan.colleges.length,20);assert.deepEqual(plan.skipped,[]);
 assert(plan.colleges.every(p=>p.after.length===1));assert(plan.relations.every(p=>p.after.length===1));
 assert.equal(BSON.EJSON.stringify(docs,{relaxed:false}),before);
 applyMock(docs,plan);const again=planExamAssociations(data,docs);assert.equal(again.relations.length,0);assert.equal(again.colleges.length,0);assert.equal(again.already.length,37);
 assert(docs.collegecourses.every(r=>r.annualFee===555));
});
test('preserve editor refs, skip mismatch and derive only exact validated active programme',()=>{
 const docs=fixture(),r=docs.collegecourses[0],college=docs.colleges[0],existing=id(),other=id();
 r.examsAccepted=[other];college.examsAccepted=[existing];
 const plan=planExamAssociations(data,docs);
 assert.equal(plan.relations.length,36);assert(plan.skipped.some(x=>x.reason.includes('different programme')));
 assert(plan.colleges.find(p=>String(p.id)===String(college._id)).after.some(x=>String(x)===String(existing)));
 // Exact college may derive its exam from a preexisting existing verified relation without rewriting it.
 const d=fixture(),p=planExamAssociations(data,d);d.collegecourses[0].examsAccepted=p.relations[0].after;
 const q=planExamAssociations(data,d);assert.equal(q.relations.length,36);assert.equal(q.colleges.length,20);
});
test('edited exam identity or unpublished/ambiguous/incorrect reference fails closed',()=>{
 const cases=[
  d=>{d.exams[0].officialWebsite='https://jeemain.nta.nic.in.example.org/'},
  d=>{d.exams[0].status='draft'},
  d=>{d.exams.push({...d.exams[0],_id:id()})},
  d=>{d.collegecourses[0].provenance.programmeSourceUrl+='other'},
  d=>{d.colleges[0].dataSourceNote+=' Demo data'},
  d=>{d.courses[0].name='Other branch'},
  d=>{d.collegecourses[0].examsAccepted='malformed'},
 ];
 for(const mutate of cases){const docs=fixture();mutate(docs);const p=planExamAssociations(data,docs);assert(p.relations.length<37);assert(p.skipped.length>0);}
});
test('digest ignores counters unrelated timestamps but detects edited exact identity, array and provenance',()=>{
 const d=fixture();const digest=()=>digestExamAssociationPlan(data,d,planExamAssociations(data,d),'test');
 const start=digest();d.colleges[0].viewCount=9;d.colleges[0].updatedAt=new Date();d.exams[0].acceptedByCollegeCount=42;d.collegecourses[0].annualFee=900;
 assert.equal(digest(),start);
 d.colleges[0].examsAccepted=[id()];assert.notEqual(digest(),start);
 d.colleges[0].examsAccepted=[];d.collegecourses[0].provenance.retrievedOn='2026-12-01';assert.notEqual(digest(),start);
});
test('verified full EJSON backup is private, preserves ids, refuses overwrites',()=>{
 const d=fixture(),p=planExamAssociations(data,d),digest=digestExamAssociationPlan(data,d,p,'test'),dir=mkdtempSync(join(tmpdir(),'verified-exam-assoc-'));
 try{
  assert.equal(backupExamAssociationSnapshot(dir,'test',d,digest).length,4);
  const saved=BSON.EJSON.parse(readFileSync(join(dir,'collegecourses.ejson'),'utf8'));
  assert.equal(String(saved[0]._id),String(d.collegecourses[0]._id));
  assert.throws(()=>backupExamAssociationSnapshot(dir,'test',d,digest));
  assert.throws(()=>backupExamAssociationSnapshot(join(process.cwd(),'bad-backup'),'test',d,digest),/outside/);
 }finally{rmSync(dir,{recursive:true,force:true});}
});
