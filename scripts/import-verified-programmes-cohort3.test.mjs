import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import { validateData, makePlan, hasNirfEvidence } from './import-verified-programmes.mjs';

const d=JSON.parse(readFileSync('data/verified/programmes-3.json','utf8'));
const mapping=JSON.parse(readFileSync('data/verified/programmes-3-mapping.json','utf8'));
const id=()=>new ObjectId();
const sourceCategory={E:'Engineering',M:'Management',P:'Pharmacy',A:'Architecture',G:'Agriculture',N:'Dental',C:'College'};
function fixture(){
 const cats=['engineering','management','pharmacy','architecture','agriculture','dental','medical'].map(slug=>({_id:id(),slug,name:slug,status:'active'}));
 const colleges=d.institutions.map(x=>({_id:id(),name:x.name,slug:x.sourceId.toLowerCase(),cityName:x.city,stateName:x.state,contact:{website:x.officialWebsite},dataSourceNote:'NIRF ('+x.sourceId+'): https://www.nirfindia.org/Rankings/2025/'+sourceCategory[x.sourceId.split('-')[1]]+'Ranking.html. Ownership reviewed.',status:'published',isDeleted:false,courses:[]}));
 // Existing canonical three-year B.Com (Hons) must not be auto-converted to four years.
 const m=cats.find(c=>c.slug==='management');
 const courses=[{_id:id(),name:'B.Com (Hons)',slug:'b-com-hons',category:m._id,categoryName:m.name,level:'Undergraduate',durationMonths:36,studyModes:['Full Time'],status:'published',isDeleted:false}];
 return {colleges,courses,collegecourses:[],coursecategories:cats};
}

test('37 exact source-linked rows, 15 distinct cohort 3/4 institutions, all explicit reviewed mappings',()=>{
 assert.equal(validateData(d).institutions.length,15);
 assert.equal(d.institutions.flatMap(i=>i.programmes).length,37);
 assert.equal(mapping.programmeMappings.length,37);
 for(const mutate of [
  p=>p.admissionsUrl='https://evil.example/',
  p=>p.durationMonths=11,
  p=>p.programmeSourceUrl='https://iith.ac.in/new-path',
  p=>p.studyMode='Full-time',
  p=>p.annualFee=12345,
  p=>p.programmeName+=' changed',
 ]){
  const copy=structuredClone(d);mutate(copy.institutions[0].programmes[0]);
  assert.throws(()=>validateData(copy));
 }
 const altered=structuredClone(d);altered.institutions[0].city='Wrong City';
 assert.throws(()=>validateData(altered),/Cohort 3 exact reviewed institution/);
});
test('plans exact programme relations and conservatively skips unapproved catalogue categories or conflicting canonical length',()=>{
 const docs=fixture(), before=JSON.stringify(docs);
 const plan=makePlan(d,docs);
 assert.equal(JSON.stringify(docs),before);
 assert.equal(plan.relations.length,32);
 assert.equal(plan.skipped.length,5);
 assert.ok(plan.skipped.some(s=>s.programme==='B.Com. (Hons.)'&&s.reason.includes('conflicts')));
 assert.equal(plan.skipped.filter(s=>s.reason.includes('category missing')).length,4);
 assert.ok(plan.courses.some(c=>c.slug==='ms-pharm-pharmaceutics'));
 assert.ok(!plan.courses.some(c=>c.slug==='m-pharm-pharmaceutics'));
 assert.ok(plan.relations.some(r=>r.courseName==='BTech (Food Technology)'&&r.studyMode==='Full Time'));
 assert.ok(plan.relations.some(r=>r.courseName==='MFSc in Aquaculture (AQC)'&&r.studyMode===undefined));
 for(const r of plan.relations)for(const field of ['annualFee','totalFee','eligibility','totalSeats','admissionOpen','applicationDeadline','cutoffSummary'])assert.equal(r[field],undefined);
});
test('supports reviewed exact NIPER Mohali website update only; source must remain precise',()=>{
 const docs=fixture(), mo=docs.colleges.find(c=>c.slug==='ir-p-u-0380');
 mo.contact.website='https://niper.gov.in/';
 assert.equal(makePlan(d,docs).relations.filter(r=>String(r.college)===String(mo._id)).length,2);
 mo.contact.website='https://niper.gov.in/not-the-institution-homepage';
 assert.equal(makePlan(d,docs).relations.filter(r=>String(r.college)===String(mo._id)).length,0);
 const sourceId='IR-C-C-6377', source='https://www.nirfindia.org/Rankings/2025/CollegeRanking.html';
 assert.ok(hasNirfEvidence('NIRF ('+sourceId+'), '+source+'.',sourceId));
 assert.equal(hasNirfEvidence('NIRF ('+sourceId+'): '+source+'.evil.test',sourceId),false);
});
