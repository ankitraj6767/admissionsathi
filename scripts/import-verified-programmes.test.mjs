import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ObjectId, BSON } from 'mongodb';
import collegeModels from '../src/db/models/college.model.ts';
const { CollegeCourse } = collegeModels;
import { validateData, makePlan, digestPlan, backupSnapshot, hasNirfEvidence } from './import-verified-programmes.mjs';

const input=JSON.parse(readFileSync('data/verified/programmes-1.json','utf8'));
const oid=()=>new ObjectId();
const clone=x=>BSON.EJSON.parse(BSON.EJSON.stringify(x));
function fixture(){
 const categories=['engineering','management','medical','nursing','paramedical','law'].map(slug=>({_id:oid(),slug,name:slug,status:'active'}));
 const cols=input.institutions.map(x=>({_id:oid(),name:x.name,slug:x.sourceId.toLowerCase(),cityName:x.city,stateName:x.state,contact:{website:x.officialWebsite},dataSourceNote:'Source ('+x.sourceId+'): https://www.nirfindia.org/Rankings/2025/'+({E:'Engineering',D:'Medical',M:'Management',L:'Law'}[x.sourceId.split('-')[1]])+'Ranking.html. Ownership reviewed.',status:'published',isDeleted:false,courses:[]}));
 const course={_id:oid(),name:'B.Tech Computer Science & Engineering',slug:'b-tech-cse',category:categories[0]._id,categoryName:'engineering',level:'Undergraduate',durationMonths:48,studyModes:['Full Time'],status:'published',isDeleted:false};
 return {colleges:cols,courses:[course],collegecourses:[],coursecategories:categories};
}
test('staged data is strict, 30 rows, all official link hosts',()=>{
 const d=validateData(input);
 assert.equal(d.institutions.length,12);assert.equal(d.institutions.flatMap(x=>x.programmes).length,30);
 for(const malicious of ['https://iitm.ac.in.evil.test/','https://evil.test/','http://iitm.ac.in/','https://user@iitm.ac.in/']) {
  const copy=structuredClone(input);copy.institutions[0].programmes[0].programmeSourceUrl=malicious;
  assert.throws(()=>validateData(copy));
 }
 const copy=structuredClone(input);copy.institutions[0].programmes[0].annualFee=1;
 assert.throws(()=>validateData(copy));
});
test('exact identity, source evidence, course reuse, missing mode and admission remain unknown',()=>{
 const docs=fixture(), before=JSON.stringify(docs), p=makePlan(input,docs);
 assert.equal(p.relations.length,29); // BS Physics skipped: no reviewed category.
 assert.equal(p.skipped.length,1);assert.match(p.skipped[0].reason,/category/);
 assert.equal(p.relations.filter(x=>String(x.course)===String(docs.courses[0]._id)).length,4);
 assert.equal(p.links.length,29);
 assert.equal(JSON.stringify(docs),before,'planning never mutates input snapshot');
 assert.equal(new CollegeCourse(p.relations[0]).admissionOpen,undefined);
 assert.equal(new CollegeCourse(p.relations[0]).studyMode,undefined);
 for(const row of p.relations){
  for(const field of ['annualFee','totalFee','totalSeats','eligibility','cutoffSummary','applicationDeadline','admissionOpen'])assert.equal(row[field],undefined);
  assert.ok(row.provenance.admissionsUrl.startsWith('https://'));assert.equal(row.examsAccepted.length,0);
 }
 assert.ok(p.relations.some(x=>x.studyMode==='Full Time'));
 assert.equal(p.relations.find(x=>x.courseName==='B.A., LL.B. (Hons.)').level,'Integrated');
});
test('preserve edited relations and block mismatched existing course / college identity',()=>{
 const docs=fixture();
 const original=makePlan(input,docs).relations[0];
 docs.collegecourses.push({...original,annualFee:99,admissionOpen:true,status:'inactive'});
 docs.colleges[1].dataSourceNote='unverified';
 docs.courses[0].durationMonths=36;
 const p=makePlan(input,docs);
 assert.ok(p.skipped.some(x=>x.reason.includes('conflicts')));
 assert.ok(p.skipped.some(x=>x.reason.includes('identity not unique')));
 assert.equal(docs.collegecourses[0].annualFee,99);
 assert.equal(docs.collegecourses[0].admissionOpen,true);
 const clean=fixture(), prev=makePlan(input,clean);
 clean.collegecourses.push({...prev.relations[0],status:'inactive'});
 assert.ok(makePlan(input,clean).skipped.some(x=>x.reason.includes('Existing CollegeCourse')));
});
test('supports both exact NIRF import note delimiters, rejects spoofed or unrelated evidence',()=>{
 const sourceId='IR-E-U-0456', official='https://www.nirfindia.org/Rankings/2025/EngineeringRanking.html';
 for(const delimiter of [': ', ', ']){
  assert.equal(hasNirfEvidence('NIRF #1 ('+sourceId+')'+delimiter+official+'. Other details unknown.',sourceId),true);
  const docs=fixture();docs.colleges[0].dataSourceNote='NIRF #1 ('+sourceId+')'+delimiter+official+'. Other details unknown.';
  assert.equal(makePlan(input,docs).relations.filter(x=>String(x.college)===String(docs.colleges[0]._id)).length,3);
 }
 for(const note of [
  '('+sourceId+'): '+official+'.evil.test',
  '('+sourceId+'): '+official+'?other=true',
  '('+sourceId+'): '+official.replace('2025','2024'),
  '('+sourceId+'): '+official.replace('Engineering','Medical'),
  '(IR-E-I-1074): '+official,
  '('+sourceId+') '+official,
  '('+sourceId+'): https://evil.test/'+official
 ])assert.equal(hasNirfEvidence(note,sourceId),false,note);
 const docs=fixture();docs.colleges[0].contact.website='https://evil.test/';
 assert.equal(makePlan(input,docs).relations.filter(x=>String(x.college)===String(docs.colleges[0]._id)).length,0);
});
test('plan digest stable across identical snapshots and changes if catalog changes',()=>{
 const docs=fixture(), p=makePlan(input,docs), digest=digestPlan(input,docs,p,'test');
 assert.equal(digest,digestPlan(input,docs,makePlan(input,docs),'test'));
 const changed=clone(docs);changed.colleges[0].name+=' changed';
 assert.notEqual(digest,digestPlan(input,changed,makePlan(input,changed),'test'));
 assert.notEqual(digest,digestPlan(input,docs,p,'other'));
});
test('digest ignores analytics counters and unrelated timestamps but detects relevant links and metadata',()=>{
 const docs=fixture();
 docs.colleges[0].viewCount=10;
 docs.courses[0].viewCount=11;
 const digest=digestPlan(input,docs,makePlan(input,docs),'test');
 const noisy=clone(docs);
 noisy.colleges[0].viewCount=100;
 noisy.colleges[0].updatedAt=new Date();
 noisy.colleges[0].compareCount=17;
 noisy.colleges[0].savedCount=19;
 noisy.courses[0].viewCount=110;
 noisy.courses[0].updatedAt=new Date();
 noisy.coursecategories[0].collegeCount=50;
 assert.equal(digest,digestPlan(input,noisy,makePlan(input,noisy),'test'));
 const linked=clone(docs);linked.colleges[0].courses.push(linked.courses[0]._id);
 assert.notEqual(digest,digestPlan(input,linked,makePlan(input,linked),'test'));
 const metadata=clone(docs);metadata.courses[0].studyModes=['Online'];
 assert.notEqual(digest,digestPlan(input,metadata,makePlan(input,metadata),'test'));
 const source=clone(docs);source.colleges[0].dataSourceNote+=' Source note edited.';
 assert.notEqual(digest,digestPlan(input,source,makePlan(input,source),'test'));
 const category=clone(docs);category.coursecategories[0].name='Edited category';
 assert.notEqual(digest,digestPlan(input,category,makePlan(input,category),'test'));
 const exists=clone(docs);exists.collegecourses.push(makePlan(input,docs).relations[0]);
 assert.notEqual(digest,digestPlan(input,exists,makePlan(input,exists),'test'));
});

test('verified EJSON backup preserves ObjectId and refuses overwrite',()=>{
 const docs=fixture(), folder=mkdtempSync(join(tmpdir(),'verified-programme-test-'));
 const result=backupSnapshot(folder,'fake',docs,'a'.repeat(64));
 assert.equal(result.length,4);
 const parsed=BSON.EJSON.parse(readFileSync(join(folder,'colleges.ejson'),'utf8'));
 assert.equal(String(parsed[0]._id),String(docs.colleges[0]._id));
 assert.ok(parsed[0]._id instanceof ObjectId);
 assert.throws(()=>backupSnapshot(folder,'fake',docs,'a'.repeat(64)),/EEXIST/);
});
