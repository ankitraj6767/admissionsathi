import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { ObjectId, BSON } from 'mongodb';
import {validateInstitutionIdentityCohort,planInstitutionIdentities,institutionIdentityDigest} from './import-verified-institution-identities.mjs';
import {backupCollegeSnapshot,validateCollegeCohort} from './import-verified-colleges.mjs';
const source=JSON.parse(readFileSync(new URL('../data/verified/official-institution-identities-1.json',import.meta.url),'utf8'));
const docs=()=>({states:[],cities:[],coursecategories:['medical','engineering'].map(slug=>({_id:new ObjectId(),slug,name:slug,status:'active'})),colleges:[],rankings:[]});
test('17 verified identities fill all four missing northeastern states, without numerical ranks',()=>{
  const data=validateInstitutionIdentityCohort(source);
  assert.equal(data.institutions.length,17);
  assert.equal(new Set(data.institutions.map(r=>r.state)).size,8);
  for(const state of ['Arunachal Pradesh','Nagaland','Sikkim','Tripura'])assert.equal(data.institutions.filter(r=>r.state===state).length,2);
  const snapshot=docs(),plan=planInstitutionIdentities(data,snapshot);
  assert.equal(plan.planned.colleges.length,17);
  assert.equal(plan.planned.states.length,8);
  assert.equal(plan.planned.states.reduce((n,r)=>n+r.collegeCount,0),17);
  assert.equal(plan.planned.cities.reduce((n,r)=>n+r.collegeCount,0),17);
  assert.equal(plan.planned.rankings,undefined);
  for(const p of plan.planned.colleges){
    assert.deepEqual(p.ranking,{});
    assert.deepEqual(p.rating,{count:0});
    assert.deepEqual(p.feeRange,{currency:'INR'});
    assert.deepEqual(p.approvals,[]);
    assert.deepEqual(p.studyModes,[]);
    assert.equal(p.hostelAvailable,undefined);
    assert.match(p.dataSourceNote,/Rank and other metrics not verified/);
    assert.equal(p.isVerified,false);
  }
  assert.deepEqual(plan,planInstitutionIdentities(data,snapshot));
  assert.throws(()=>validateCollegeCohort(source)); // existing strict ranked cohort contract unchanged
});
test('refuses modified evidence, unknown source IDs, fake rank/score, exact duplicates or spoof domains',()=>{
  for(const mutate of [
    r=>{r.institutions[0].website='https://nitap.ac.in.example.org/';},
    r=>{r.institutions[0].city='Itanagar';},
    r=>{r.institutions[0].governmentSource='https://www.education.gov.in/other';},
    r=>{r.institutions[0].rank=1;r.institutions[0].score=99;},
    r=>{r.institutions[0].sourceId='issuer-unreviewed';},
    r=>{r.institutions[0].ownership='Private';},
    r=>{r.institutions[1]=structuredClone(r.institutions[0]);},
  ]){const x=structuredClone(source);mutate(x);assert.throws(()=>validateInstitutionIdentityCohort(x));}
});
test('skips exact name, documented alias, website or historic alternate domain, even hidden or deleted profiles',()=>{
  const snapshot=docs();
  snapshot.colleges.push({_id:new ObjectId(),name:'National Institute of Technology Arunachal Pradesh',slug:'editor-preserved',status:'draft',isDeleted:true});
  snapshot.colleges.push({_id:new ObjectId(),name:'Editor name',contact:{website:'https://old.nitamanipur.in/some-page'}});
  snapshot.colleges.push({_id:new ObjectId(),name:'NEHU'});
  snapshot.rankings.push({_id:new ObjectId(),collegeName:'Goa University'});
  const before=BSON.EJSON.stringify(snapshot,{relaxed:false});
  const plan=planInstitutionIdentities(source,snapshot);
  assert.equal(plan.planned.colleges.length,13);
  assert.equal(plan.skipped.length,4);
  assert.equal(BSON.EJSON.stringify(snapshot,{relaxed:false}),before);
});
test('rerun preserves previous inserts and rejects inactive or ambiguous geography and categories',()=>{
  const snapshot=docs(),first=planInstitutionIdentities(source,snapshot);
  for(const name of ['states','cities','colleges'])snapshot[name].push(...first.planned[name]);
  assert.equal(planInstitutionIdentities(source,snapshot).planned.colleges.length,0);
  assert.equal(planInstitutionIdentities(source,snapshot).skipped.length,17);
  const a=docs();a.states.push({_id:new ObjectId(),name:'Arunachal Pradesh',slug:'arunachal-pradesh',code:'AR',status:'inactive'});
  assert.throws(()=>planInstitutionIdentities(source,a),/State identity needs review/);
  const b=docs();b.coursecategories.push({_id:new ObjectId(),slug:'engineering',status:'active'});
  assert.throws(()=>planInstitutionIdentities(source,b),/Ambiguous category/);
});
test('digest binds identity fields, plan, source and DB; verified backups use exclusive writes',()=>{
  const snapshot=docs(),plan=planInstitutionIdentities(source,snapshot),digest=institutionIdentityDigest(source,snapshot,plan,'preview');
  assert.equal(digest,institutionIdentityDigest(source,snapshot,plan,'preview'));
  assert.notEqual(digest,institutionIdentityDigest(source,snapshot,plan,'different'));
  snapshot.colleges.push({_id:new ObjectId(),name:'Editor record',contact:{website:'https://example.org'},status:'draft'});
  assert.notEqual(digest,institutionIdentityDigest(source,snapshot,plan,'preview'));
  const folder=mkdtempSync(join(tmpdir(),'institution-identity-test-'));
  try{
    assert.equal(backupCollegeSnapshot(folder,'preview',snapshot,digest).length,5);
    const saved=BSON.EJSON.parse(readFileSync(join(folder,'colleges.ejson'),'utf8'),{relaxed:false});
    assert.equal(String(saved[0]._id),String(snapshot.colleges[0]._id));
    assert.throws(()=>backupCollegeSnapshot(folder,'preview',snapshot,digest),/EEXIST/);
  }finally{rmSync(folder,{recursive:true,force:true});}
});
