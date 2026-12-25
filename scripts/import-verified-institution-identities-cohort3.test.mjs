import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId, BSON } from 'mongodb';
import {validateInstitutionIdentityCohort,planInstitutionIdentities,institutionIdentityDigest} from './import-verified-institution-identities.mjs';
const load=file=>JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8'));
const cohorts=[1,2,3].map(i=>load('official-institution-identities-'+i+'.json'));
const source=cohorts[2];
const docs=()=>({states:[],cities:[],coursecategories:['medical','engineering'].map(slug=>({_id:new ObjectId(),slug,name:slug,status:'active'})),colleges:[],rankings:[]});
test('16 third-cohort source-linked identities across seven regions, with two exact Union Territories',()=>{
 const validated=validateInstitutionIdentityCohort(source);
 assert.equal(validated.institutions.length,16);
 assert.equal(new Set(validated.institutions.map(r=>r.state)).size,7);
 for(const state of ['Jammu and Kashmir','Ladakh','Bihar','Jharkhand','Himachal Pradesh','Madhya Pradesh','Haryana']) assert.ok(validated.institutions.some(r=>r.state===state));
 const p=planInstitutionIdentities(source,docs());
 assert.equal(p.planned.colleges.length,16);assert.equal(p.planned.rankings,undefined);
 assert.deepEqual(p.planned.states.filter(s=>s.isUnionTerritory).map(s=>s.code).sort(),['JK','LA']);
 for(const c of p.planned.colleges) {
  assert.deepEqual(c.ranking,{});assert.deepEqual(c.feeRange,{currency:'INR'});assert.deepEqual(c.approvals,[]);assert.deepEqual(c.courses,[]);assert.deepEqual(c.accreditation,[]);assert.deepEqual(c.placement,{topRecruiters:[]});
  assert.equal(c.isVerified,false);assert.equal(c.status,'published');assert.ok(c.dataSourceNote.endsWith('Rank and other metrics not verified.'));
 }
});
test('all three exact cohorts add 52 distinct records without changing previously stored records; rerun is idempotent',()=>{
 const d=docs();
 for(const cohort of cohorts){
  const before=BSON.EJSON.stringify(d,{relaxed:false}), p=planInstitutionIdentities(cohort,d);
  assert.equal(p.skipped.length,0);
  assert.equal(p.planned.colleges.length,cohort.institutions.length);
  assert.equal(BSON.EJSON.stringify(d,{relaxed:false}),before);
  for(const k of ['states','cities','colleges'])d[k].push(...p.planned[k]);
 }
 assert.equal(d.colleges.length,52);
 for(const cohort of cohorts)assert.equal(planInstitutionIdentities(cohort,d).planned.colleges.length,0);
});
test('exact names, aliases, legacy domains, source markers, canonical domains and ranking names preserve records without overwrite',()=>{
 const d=docs();
 d.colleges.push({_id:new ObjectId(),name:'BGSBU',status:'archived',isDeleted:true});
 d.colleges.push({_id:new ObjectId(),name:'Other old official page',contact:{website:'https://cuh.org/path'}});
 d.colleges.push({_id:new ObjectId(),name:'Other editor record',contact:{website:'https://www.aiimsjammu.edu.in/facilities'}});
 d.colleges.push({_id:new ObjectId(),name:'Other draft',dataSourceNote:'Official institution identity (issuer-university-ladakh): previous evidence'});
 d.rankings.push({_id:new ObjectId(),collegeName:'Central University of Jammu'});
 const before=BSON.EJSON.stringify(d,{relaxed:false}),p=planInstitutionIdentities(source,d);
 assert.equal(p.skipped.length,5);assert.equal(p.planned.colleges.length,11);
 assert.equal(BSON.EJSON.stringify(d,{relaxed:false}),before);
});
test('rank or unsupported evidence variants, mismatched geography and duplicate rows reject',()=>{
 for(const mutate of [
  d=>{d.institutions[0].rank=1;},
  d=>{d.institutions[0].ownership='Private';},
  d=>{d.institutions[0].city='Jammu';},
  d=>{d.institutions[0].governmentSource='https://fake.example/';},
  d=>{d.institutions[0].website='https://cujammu.ac.in.fake.example/';},
  d=>{d.institutions[0].aliases.push('unreviewed');},
  d=>{d.institutions[1]=structuredClone(d.institutions[0]);},
 ]){const d=structuredClone(source);mutate(d);assert.throws(()=>validateInstitutionIdentityCohort(d))}
 const d=docs();d.states.push({_id:new ObjectId(),name:'Ladakh',code:'LA',slug:'ladakh',status:'archived'});
 assert.throws(()=>planInstitutionIdentities(source,d),/State identity needs review/);
});
test('digest binds snapshot, exact manifest and target database without requiring live network',()=>{
 const d=docs(), p=planInstitutionIdentities(source,d),digest=institutionIdentityDigest(source,d,p,'one');
 assert.equal(digest,institutionIdentityDigest(source,d,p,'one'));
 assert.notEqual(digest,institutionIdentityDigest(source,d,p,'two'));
 d.colleges.push({_id:new ObjectId(),name:'LNMU',status:'draft'});
 assert.notEqual(digest,institutionIdentityDigest(source,d,planInstitutionIdentities(source,d),'one'));
});
