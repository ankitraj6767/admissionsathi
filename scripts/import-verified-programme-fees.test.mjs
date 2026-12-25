import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ObjectId, BSON } from 'mongodb';
import mongoose from 'mongoose';
import { validateFeeData, makeFeePlan, digestFeePlan, backupFeeSnapshot } from './import-verified-programme-fees.mjs';
import * as evidenceModule from '../src/lib/programme-fee-evidence.ts';
const { storedFeeScheduleListSchema, feeEvidenceNotice, FEE_BASIS_LABELS, formatFeeEvidenceAmount } = evidenceModule.default ?? evidenceModule;

const input=JSON.parse(readFileSync('data/verified/programme-fee-evidence-1.json','utf8'));
const cohort=JSON.parse(readFileSync('data/verified/programmes-1.json','utf8'));
const id=()=>new ObjectId(), clone=x=>BSON.EJSON.parse(BSON.EJSON.stringify(x));
const targets=[
 ['B.Tech. in Computer Science and Engineering','b-tech-cse','B.Tech Computer Science & Engineering'],
 ['B.Tech. in Computer Science & Engineering','b-tech-cse','B.Tech Computer Science & Engineering'],
 ['B.Tech. in Aerospace Engineering','b-tech-aerospace','B.Tech. in Aerospace Engineering'],
 ['B.Tech. in Electrical Engineering','b-tech-electrical','B.Tech. in Electrical Engineering'],
 ['B.Tech. in Mechanical Engineering','b-tech-mechanical','B.Tech. in Mechanical Engineering'],
 ['One Year MBA (MBA-PGPX)','mba-pgpx','One Year MBA (MBA-PGPX)'],
 ['Post Graduate Programme in Management (PGP) – MBA','mba','Master of Business Administration (MBA)'],
 ['Post Graduate Programme in Business Analytics (PGPBA) – MBA (Business Analytics)','mba-business-analytics','MBA (Business Analytics)'],
 ['Post Graduate Programme in Management (PGP)','pgp-management','Post Graduate Programme in Management (PGP)'],
 ['Post Graduate Programme in Finance (PGP-Finance)','pgp-finance','Post Graduate Programme in Finance (PGP-Finance)'],
 ['Bachelor of Medicine and Bachelor of Surgery (M.B.B.S.)','mbbs','MBBS'],
 ['Bachelor of Medicine and Bachelor of Surgery (MBBS)','mbbs','MBBS'],
 ['B.Sc. (Hons.) Nursing','b-sc-hons-nursing','B.Sc. (Hons.) Nursing'],
 ['BSc Degree in Nursing','b-sc-nursing','B.Sc Nursing'],
 ['B.A., LL.B. (Hons.)','ba-llb','BA LLB (Hons)','Integrated'],
 ['B.A.LL.B.(Hons.)','ba-llb','BA LLB (Hons)','Integrated'],
 ['LL.M. (Master of Laws)','llm','LLM'],['LL.M. (One Year)','llm','LLM'],
];
function fixture(){
  const colleges=[],courses=[],collegecourses=[];
  for(const i of cohort.institutions){
    const c={_id:id(),name:i.name,slug:i.sourceId.toLowerCase(),cityName:i.city,stateName:i.state,contact:{website:i.officialWebsite},status:'published',isDeleted:false,dataSourceNote:'NIRF ('+i.sourceId+'), https://www.nirfindia.org/Rankings/2025/'+({E:'Engineering',D:'Medical',M:'Management',L:'Law'}[i.sourceId.split('-')[1]])+'Ranking.html. Ownership reviewed.',courses:[]};
    colleges.push(c);
    for(const p of i.programmes){
      if(!input.rows.some(r=>r.sourceId===i.sourceId&&r.programmeName===p.programmeName))continue;
      const target=targets.find(t=>t[0]===p.programmeName),level=target[3]??p.level;
      let course=courses.find(x=>x.slug===target[1]);
      if(!course){course={_id:id(),name:target[2],slug:target[1],status:'published',isDeleted:false,level,durationMonths:p.durationMonths,studyModes:['Full Time']};courses.push(course);}
      c.courses.push(course._id);
      collegecourses.push({_id:id(),college:c._id,collegeName:c.name,collegeSlug:c.slug,course:course._id,courseName:p.programmeName,status:'active',level,durationMonths:p.durationMonths,...(p.studyMode?{studyMode:'Full Time'}:{}),provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl},annualFee:1234,totalFee:4567,hostelFee:789});
    }
  }
  return {colleges,courses,collegecourses};
}
test('all exact official staged fee facts validate; spoofed source, unknown basis and mismatched programme fail',()=>{
 const data=validateFeeData(input,cohort);
 assert.equal(data.rows.length,26);assert.equal(data.rows.flatMap(r=>r.fees).length,104);
 for(const bad of ['https://iitm.ac.in.evil.org/','https://other.example/','http://iitm.ac.in/','https://user@iitm.ac.in/']){
  const x=structuredClone(input);x.rows[0].sourceUrl=bad;assert.throws(()=>validateFeeData(x,cohort));
 }
 const x=structuredClone(input);x.rows[0].fees[0].basis='estimated_annual';assert.throws(()=>validateFeeData(x,cohort));
 const y=structuredClone(input);y.rows[0].programmeName+=' misleading';assert.throws(()=>validateFeeData(y,cohort));
 const z=structuredClone(input);z.rows.push(z.rows[0]);assert.throws(()=>validateFeeData(z,cohort),/Duplicate/);
});
test('all 26 schedules append to 24 exact relations, retaining full evidence but no scalar fee changes',()=>{
 const docs=fixture(),before=JSON.stringify(docs),plan=makeFeePlan(input,cohort,docs);
 assert.equal(plan.updates.length,24);assert.equal(plan.updates.flatMap(x=>x.added).length,26);
 assert.equal(plan.skipped.length,0);assert.equal(plan.sourceBlockers.length,6);
 assert.equal(JSON.stringify(docs),before,'pure planner cannot edit input records');
 for(const p of plan.updates){
  assert.ok(!('annualFee' in p)&&!('totalFee' in p)&&!('hostelFee' in p));
  assert.ok(storedFeeScheduleListSchema.safeParse(p.after).success);
  for(const s of p.after)assert.deepEqual(s.fees,input.rows.find(x=>x.sourceId===s.sourceId&&x.programmeName===s.programmeName&&x.academicCycle===s.academicCycle).fees);
 }
 assert.equal(plan.updates.flatMap(x=>x.added).filter(s=>s.historical).length,2);
 assert.equal(plan.updates.flatMap(x=>x.added).flatMap(s=>s.fees).filter(f=>f.provisional).length,4);
});
test('idempotent and edited schedules preserved; existing edited scalar metrics untouched',()=>{
 const docs=fixture(),first=makeFeePlan(input,cohort,docs);
 for(const p of first.updates)docs.collegecourses.find(x=>String(x._id)===String(p.id)).feeEvidence=p.after;
 const rerun=makeFeePlan(input,cohort,docs);
 assert.equal(rerun.updates.length,0);assert.equal(rerun.skipped.length,26);
 assert.ok(rerun.skipped.every(x=>x.reason==='Already imported exact evidence'));
 const target=docs.collegecourses.find(x=>x.feeEvidence?.length===1);
 target.feeEvidence[0].fees[0].amount+=5;target.annualFee=999;
 const conflict=makeFeePlan(input,cohort,docs);
 assert.equal(conflict.updates.length,0);assert.ok(conflict.skipped.some(x=>x.reason.includes('differs')));
 assert.equal(target.annualFee,999);
});
test('blocks ambiguous, inactive, forged provenance, wrong linked Course and malformed prior evidence',()=>{
 const docs=fixture(), target=docs.collegecourses[0];
 docs.collegecourses.push({...target,_id:id()});
 assert.ok(makeFeePlan(input,cohort,docs).skipped.some(x=>x.reason.includes('not unique')));
 docs.collegecourses.pop();target.status='inactive';
 assert.ok(makeFeePlan(input,cohort,docs).skipped.some(x=>x.reason.includes('relation')));
 target.status='active';const original=target.provenance.sourceId;target.provenance.sourceId='IR-E-I-1074';
 assert.ok(makeFeePlan(input,cohort,docs).skipped.some(x=>x.reason.includes('provenance')));
 target.provenance.sourceId=original;const c=docs.courses.find(x=>String(x._id)===String(target.course));c.slug='incorrect-degree';
 assert.ok(makeFeePlan(input,cohort,docs).skipped.some(x=>x.reason.includes('canonical Course')));
 c.slug='b-tech-cse';target.feeEvidence=[{unrecognized:true}];
 assert.ok(makeFeePlan(input,cohort,docs).skipped.some(x=>x.reason.includes('unrecognized')));
});
test('digest ignores analytics/timestamps yet detects link edits, scalar metrics and prior evidence',()=>{
 const docs=fixture(),plan=makeFeePlan(input,cohort,docs),digest=digestFeePlan(input,cohort,docs,plan,'test');
 const noise=clone(docs);noise.colleges[0].viewCount=999;noise.colleges[0].updatedAt=new Date();noise.courses[0].viewCount=100;noise.collegecourses[0].updatedAt=new Date();
 assert.equal(digest,digestFeePlan(input,cohort,noise,makeFeePlan(input,cohort,noise),'test'));
 const changed=clone(docs);changed.colleges[0].courses=[];
 assert.notEqual(digest,digestFeePlan(input,cohort,changed,makeFeePlan(input,cohort,changed),'test'));
 const metrics=clone(docs);metrics.collegecourses[0].annualFee=42;
 assert.notEqual(digest,digestFeePlan(input,cohort,metrics,makeFeePlan(input,cohort,metrics),'test'));
 const prior=clone(docs);prior.collegecourses[0].feeEvidence=makeFeePlan(input,cohort,prior).updates[0].after;
 assert.notEqual(digest,digestFeePlan(input,cohort,prior,makeFeePlan(input,cohort,prior),'test'));
});
test('shared schema accepts actual model path and refuses arbitrary/forged nested objects',()=>{
 const schema=new mongoose.Schema({feeEvidence:{type:[mongoose.Schema.Types.Mixed],default:undefined,validate:{validator:v=>storedFeeScheduleListSchema.safeParse(v).success}}});
 const Model=mongoose.model('OfflineFeeEvidenceTest',schema);
 const valid=makeFeePlan(input,cohort,fixture()).updates[0].after;
 assert.equal(new Model({feeEvidence:valid}).validateSync(),undefined);
 const bad=structuredClone(valid);bad[0].sourceUrl='https://fake.example';
 assert.ok(new Model({feeEvidence:bad}).validateSync());
 assert.equal(new Model({}).feeEvidence,undefined);
 assert.equal(FEE_BASIS_LABELS.first_semester,'First semester only');
 assert.equal(formatFeeEvidenceAmount({currency:'INR',amount:100000}),'₹1,00,000');
 assert.match(feeEvidenceNotice(input.rows.find(s=>s.historical))[0],/Historical/);
});
test('verified EJSON backup retains ObjectId and refuses overwrite',()=>{
 const docs=fixture(),dir=mkdtempSync(join(tmpdir(),'fee-import-test-'));
 const manifest=backupFeeSnapshot(dir,'fake',docs,'a'.repeat(64));
 assert.equal(manifest.length,3);
 const stored=BSON.EJSON.parse(readFileSync(join(dir,'collegecourses.ejson'),'utf8'));
 assert.ok(stored[0]._id instanceof ObjectId);
 assert.equal(String(stored[0]._id),String(docs.collegecourses[0]._id));
 assert.throws(()=>backupFeeSnapshot(dir,'fake',docs,'a'.repeat(64)),/EEXIST/);
});
