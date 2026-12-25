import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import { validateFeeData, makeFeePlan, digestFeePlan } from './import-verified-programme-fees.mjs';
const load=p=>JSON.parse(readFileSync(p,'utf8'));
const data=load('data/verified/programme-fee-evidence-2.json');
const maps=load('data/verified/programme-fee-evidence-2-mapping.json').programmeMappings;
const cohort={institutions:[...load('data/verified/programmes-2.json').institutions,...load('data/verified/programmes-3.json').institutions]};
const categories={E:'Engineering',M:'Management',L:'Law',P:'Pharmacy',G:'Agriculture',A:'Architecture'};
function fixture(){
 const docs={colleges:[],courses:[],collegecourses:[]};
 for(const row of data.rows){
   const i=cohort.institutions.find(x=>x.sourceId===row.sourceId);
   const p=i.programmes.find(x=>x.programmeName===row.programmeName);
   const m=maps.find(x=>x.sourceId===i.sourceId&&x.exactProgrammeName===p.programmeName);
   let c=docs.colleges.find(x=>x.name===i.name);
   if(!c){c={_id:new ObjectId(),name:i.name,slug:i.sourceId.toLowerCase(),cityName:i.city,stateName:i.state,contact:{website:i.officialWebsite},status:'published',isDeleted:false,dataSourceNote:'NIRF ('+i.sourceId+'): https://www.nirfindia.org/Rankings/2025/'+categories[i.sourceId.split('-')[1]]+'Ranking.html. Ownership reviewed.',courses:[]};docs.colleges.push(c);}
   let course=docs.courses.find(x=>x.slug===m.canonicalCourseSlug);
   if(!course){course={_id:new ObjectId(),name:m.canonicalCourseName,slug:m.canonicalCourseSlug,status:'published',isDeleted:false,level:m.level,durationMonths:p.durationMonths,studyModes:['Full Time']};docs.courses.push(course);}
   c.courses.push(course._id);
   docs.collegecourses.push({_id:new ObjectId(),college:c._id,collegeName:c.name,collegeSlug:c.slug,course:course._id,courseName:p.programmeName,status:'active',level:m.level,durationMonths:p.durationMonths,...(p.studyMode?{studyMode:'Full Time'}:{}),provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl},annualFee:1111,totalFee:2222,hostelFee:3333});
 }
 return docs;
}
test('all 17 schedules validate and append to exact relation without scalar fee fields',()=>{
 const valid=validateFeeData(data,cohort);assert.equal(valid.rows.length,17);
 assert.equal(valid.rows.flatMap(x=>x.fees).length,120);
 const docs=fixture(),plan=makeFeePlan(data,cohort,docs);
 assert.equal(plan.updates.length,17);assert.deepEqual(plan.skipped,[]);
 assert.ok(plan.updates.every(p=>!('annualFee' in p)&&!('totalFee' in p)&&!('hostelFee' in p)));
 const d0=digestFeePlan(data,cohort,docs,plan,'test');
 docs.colleges[0].viewCount=42;
 assert.equal(digestFeePlan(data,cohort,docs,makeFeePlan(data,cohort,docs),'test'),d0);
 docs.collegecourses[0].annualFee=9999;
 assert.notEqual(digestFeePlan(data,cohort,docs,makeFeePlan(data,cohort,docs),'test'),d0);
});
test('same-title fee evidence cannot attach across institutions or branch/category mismatches',()=>{
 let x=structuredClone(data);x.rows[0].sourceId=x.rows[6].sourceId;assert.throws(()=>validateFeeData(x,cohort));
 x=structuredClone(data);x.rows[0].sourceUrl='https://cept.ac.in.evil.org/fake';assert.throws(()=>validateFeeData(x,cohort));
 x=structuredClone(data);x.rows[0].sourceUrl='https://cept.ac.in/unreviewed';assert.throws(()=>validateFeeData(x,cohort));
 x=structuredClone(data);x.rows[0].programmeSourceUrl='https://cept.ac.in/unknown';assert.throws(()=>validateFeeData(x,cohort));
 const docs=fixture();const c=docs.colleges.find(x=>x.name.includes('NIPER')||x.name.includes('Pharmaceutical Education and Research, Mohali'));c.contact.website='https://niper.gov.in/';
 assert.equal(makeFeePlan(data,cohort,docs).updates.length,17);
 c.contact.website='https://niper.gov.in/unreviewed';assert.equal(makeFeePlan(data,cohort,docs).updates.length,15);
});
test('modified course evidence and rerun preserve existing verified evidence',()=>{
 const docs=fixture();const plan=makeFeePlan(data,cohort,docs);
 docs.collegecourses[0].feeEvidence=plan.updates[0].after;
 assert.equal(makeFeePlan(data,cohort,docs).updates.length,16);
 docs.collegecourses[1].provenance.programmeSourceUrl='https://cept.ac.in/unreviewed';
 assert.equal(makeFeePlan(data,cohort,docs).updates.length,15);
});
