import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ObjectId} from 'mongodb';
import {validateInstitutionIdentityCohort,planInstitutionIdentities} from './import-verified-institution-identities.mjs';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const source=read('official-institution-identities-6.json'),row=source.institutions[0];
test('IGNOU exact central university headquarters identity only, no ranks or programme claims',()=>{
  assert.equal(validateInstitutionIdentityCohort(source).institutions.length,1);
  const docs={colleges:[],states:[],cities:[],rankings:[],coursecategories:[]};
  const plan=planInstitutionIdentities(source,docs);
  assert.equal(plan.planned.colleges.length,1);
  const c=plan.planned.colleges[0];
  assert.equal(c.slug,'indira-gandhi-national-open-university-new-delhi');
  assert.equal(c.name,row.name);assert.equal(c.cityName,'New Delhi');assert.equal(c.stateName,'Delhi');
  assert.equal(c.ownership,'Government');assert.equal(c.contact.website,row.website);
  assert.deepEqual(c.categories,[]);assert.deepEqual(c.courses,[]);assert.deepEqual(c.examsAccepted,[]);
  assert.deepEqual(c.approvals,[]);assert.deepEqual(c.ranking,{});assert.deepEqual(c.studyModes,[]);
  assert.equal(c.isVerified,false);assert(c.dataSourceNote.includes('Official institution identity (issuer-ignou-new-delhi): '+row.governmentSource));
  assert.equal(plan.planned.states[0].code,'DL');assert.equal(plan.planned.states[0].isUnionTerritory,true);
});
test('preserves hidden, deleted, name/alias/domain and historical rank collisions',()=>{
  for(const docs of [
    {colleges:[{_id:new ObjectId(),name:'IGNOU',status:'archived',isDeleted:true}],rankings:[]},
    {colleges:[{_id:new ObjectId(),name:'Existing protected record',aliases:['Indira Gandhi National Open University']}],rankings:[]},
    {colleges:[{_id:new ObjectId(),name:'Other record',contact:{website:'https://regional.ignou.ac.in/'}}],rankings:[]},
    {colleges:[],rankings:[{_id:new ObjectId(),collegeName:row.name}]},
  ]){const plan=planInstitutionIdentities(source,{...docs,states:[],cities:[],coursecategories:[]});assert.equal(plan.planned.colleges.length,0);assert.equal(plan.skipped.length,1);}
});
test('rejects changed exact institution data, wrong source date and prior-cohort date substitution',()=>{
  for(const mutate of [
    s=>s.retrievedOn='2026-12-26',s=>s.institutions[0].city='Delhi',s=>s.institutions[0].website='https://www.example.org/',
    s=>s.institutions[0].categorySlug='engineering',s=>s.institutions[0].governmentSource='https://www.education.gov.in/other',
  ]){const x=structuredClone(source);mutate(x);assert.throws(()=>validateInstitutionIdentityCohort(x));}
  const old=read('official-institution-identities-1.json');assert.doesNotThrow(()=>validateInstitutionIdentityCohort(old));
  old.retrievedOn='2026-12-27';assert.throws(()=>validateInstitutionIdentityCohort(old),/retrieval date mismatch/);
});
