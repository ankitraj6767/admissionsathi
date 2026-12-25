import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId, BSON } from 'mongodb';
import {validateInstitutionIdentityCohort,planInstitutionIdentities,institutionIdentityDigest} from './import-verified-institution-identities.mjs';
const load=file=>JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8'));
const source=load('official-institution-identities-2.json'), first=load('official-institution-identities-1.json');
const docs=()=>({states:[],cities:[],coursecategories:['medical','engineering'].map(slug=>({_id:new ObjectId(),slug,name:slug,status:'active'})),colleges:[],rankings:[]});
test('19 exact government identity profiles across eight states, no imported rank or claims',()=>{
  const validated=validateInstitutionIdentityCohort(source);
  assert.equal(validated.institutions.length,19);
  assert.equal(new Set(validated.institutions.map(r=>r.state)).size,8);
  assert.ok(['Andhra Pradesh','Odisha','Chhattisgarh','Jharkhand','Uttarakhand','Himachal Pradesh','Assam'].every(s=>validated.institutions.some(r=>r.state===s)));
  const p=planInstitutionIdentities(source,docs());
  assert.equal(p.planned.colleges.length,19);
  assert.equal(p.planned.rankings,undefined);
  for(const c of p.planned.colleges){
    assert.deepEqual(c.ranking,{});assert.deepEqual(c.feeRange,{currency:'INR'});assert.deepEqual(c.approvals,[]);assert.deepEqual(c.courses,[]);
    assert.equal(c.isVerified,false);assert.equal(c.status,'published');
  }
});
test('both cohorts remain distinct and additive; second rerun inserts nothing',()=>{
  const d=docs(),a=planInstitutionIdentities(first,d);
  for(const k of ['states','cities','colleges'])d[k].push(...a.planned[k]);
  const b=planInstitutionIdentities(source,d);
  assert.equal(b.planned.colleges.length,19);assert.equal(b.skipped.length,0);
  assert.ok(!b.planned.states.some(s=>s.name==='Arunachal Pradesh'));
  for(const k of ['states','cities','colleges'])d[k].push(...b.planned[k]);
  assert.equal(planInstitutionIdentities(source,d).planned.colleges.length,0);
});
test('exact alias, legacy domain, current website, rank conflicts skip existing editor records',()=>{
  const d=docs();
  d.colleges.push({_id:new ObjectId(),name:'Bastar University',status:'draft',isDeleted:true});
  d.colleges.push({_id:new ObjectId(),name:'Other older page',contact:{website:'https://www.rdwuniversity.nic.in/'}});
  d.colleges.push({_id:new ObjectId(),name:'Existing manually edited',contact:{website:'https://aiimsguwahati.ac.in/info'}});
  d.rankings.push({_id:new ObjectId(),collegeName:'AIIMS Bilaspur'});
  const before=BSON.EJSON.stringify(d,{relaxed:false});
  const result=planInstitutionIdentities(source,d);
  assert.equal(result.skipped.length,4);assert.equal(result.planned.colleges.length,15);
  assert.equal(BSON.EJSON.stringify(d,{relaxed:false}),before);
});
test('foreign source, changed city, unsupported rank, duplicate or document variant fails',()=>{
  for(const mutate of [
    v=>{v.institutions[0].name='Fake University';},
    v=>{v.institutions[1].city='Vizianagaram';},
    v=>{v.institutions[0].governmentSource='https://example.org/';},
    v=>{v.institutions[0].rank=1;},
    v=>{v.institutions[1]=structuredClone(v.institutions[0]);},
  ]) {const x=structuredClone(source);mutate(x);assert.throws(()=>validateInstitutionIdentityCohort(x));}
});
test('digest binds cohort/database and stateful snapshot; same city name in a different state never merges',()=>{
  const d=docs(),state={_id:new ObjectId(),name:'Jammu and Kashmir',slug:'jammu-and-kashmir',status:'active'};
  d.states.push(state);d.cities.push({_id:new ObjectId(),name:'Srinagar',slug:'srinagar',state:state._id,status:'active'});
  const p=planInstitutionIdentities(source,d);
  const s=p.planned.states.find(r=>r.name==='Uttarakhand');
  const city=p.planned.cities.find(r=>r.name==='Srinagar');
  assert.equal(String(city.state),String(s._id)); assert.notEqual(city.slug,'srinagar');
  const digest=institutionIdentityDigest(source,d,p,'preview');
  assert.equal(digest,institutionIdentityDigest(source,d,p,'preview'));
  assert.notEqual(digest,institutionIdentityDigest(source,d,p,'different'));
});
