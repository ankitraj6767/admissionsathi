import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {ObjectId,BSON} from 'mongodb';
import {validateInstitutionIdentityCohort,planInstitutionIdentities,institutionIdentityDigest} from './import-verified-institution-identities.mjs';
import {validateNongovernmentInstitutionIdentityCohort,planNongovernmentInstitutionIdentities} from './import-verified-nongovernment-institution-identities.mjs';
const read=file=>JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8'));
const cohorts=[1,2,3,4].map(n=>read('official-institution-identities-'+n+'.json'));
const source=cohorts[3],privateSource=read('official-nongovernment-institution-identities-1.json');
const docs=()=>({states:[],cities:[],colleges:[],rankings:[],coursecategories:['engineering','medical'].map(slug=>({_id:new ObjectId(),name:slug,slug,status:'active'}))});
test('15 new public identities: seven AIIMS, five NIDs and three central universities, no numerical ranking or programme data',()=>{
 const rows=validateInstitutionIdentityCohort(source).institutions;
 assert.equal(rows.length,15);
 assert.equal(rows.filter(r=>r.category==='Medical').length,7);
 assert.equal(rows.filter(r=>r.category==='Design'&&r.categorySlug===null).length,5);
 assert.equal(rows.filter(r=>r.category==='University').length,3);
 const p=planInstitutionIdentities(source,docs());
 assert.equal(p.planned.colleges.length,15);
 assert.equal(p.planned.states.find(r=>r.name==='Telangana').code,'TG');
 for(const r of p.planned.colleges){
  assert.equal(r.ownership,'Government');
  assert.deepEqual(r.ranking,{});
  assert.deepEqual(r.feeRange,{currency:'INR'});
  assert.deepEqual(r.approvals,[]);
  assert.deepEqual(r.courses,[]);
  assert.deepEqual(r.accreditation,[]);
  assert.deepEqual(r.placement,{topRecruiters:[]});
  assert.equal(r.isVerified,false);
  assert.equal(r.status,'published');
  if(r.name.startsWith('National Institute of Design'))assert.deepEqual(r.categories,[]);
 }
});
test('all four government plus private/deemed reviewed cohorts coexist without overwrites or duplicate identity',()=>{
 const d=docs();
 for(const cohort of cohorts){
  const before=BSON.EJSON.stringify(d),p=planInstitutionIdentities(cohort,d);
  assert.equal(p.skipped.length,0);assert.equal(p.planned.colleges.length,cohort.institutions.length);
  assert.equal(BSON.EJSON.stringify(d),before);
  for(const k of ['states','cities','colleges'])d[k].push(...p.planned[k]);
 }
 assert.equal(d.colleges.length,67);
 validateNongovernmentInstitutionIdentityCohort(privateSource);
 const p=planNongovernmentInstitutionIdentities(privateSource,d);assert.equal(p.skipped.length,0);assert.equal(p.planned.colleges.length,19);
 for(const k of ['states','cities','colleges'])d[k].push(...p.planned[k]);
 assert.equal(d.colleges.length,86);
 for(const cohort of cohorts)assert.equal(planInstitutionIdentities(cohort,d).planned.colleges.length,0);
});
test('protect exact current and legacy domain, alias, source marker, archived and ranking collisions',()=>{
 const d=docs();
 d.colleges.push({_id:new ObjectId(),name:'AIIMS Bathinda',status:'archived',isDeleted:true});
 d.colleges.push({_id:new ObjectId(),name:'Editor site',contact:{website:'https://www.manuu.ac.in/legacy'}});
 d.colleges.push({_id:new ObjectId(),name:'Other editor record',contact:{website:'https://admissions.nid.edu/'}});
 d.colleges.push({_id:new ObjectId(),name:'Draft',dataSourceNote:'Official institution identity (issuer-nid-assam): historical source'});
 d.rankings.push({_id:new ObjectId(),collegeName:'AIIMS Nagpur'});
 const before=BSON.EJSON.stringify(d),p=planInstitutionIdentities(source,d);
 assert.equal(p.skipped.length,5);assert.equal(p.planned.colleges.length,10);assert.equal(BSON.EJSON.stringify(d),before);
 assert.equal(p.skipped.some(row=>row.sourceId==='issuer-aiims-nagpur'),true);
});
test('reject modified ownership, rank, claimed design course category, source URL or campus and duplicate records; digest gates changed snapshot',()=>{
 for(const mutate of [
  d=>{d.institutions[0].rank=7;},
  d=>{d.institutions[0].ownership='Private';},
  d=>{d.institutions[1].city='Unverified campus';},
  d=>{d.institutions[2].governmentSource='https://evil.gov.example/';},
  d=>{d.institutions[7].categorySlug='design';},
  d=>{d.institutions[1]=structuredClone(d.institutions[0]);},
 ]){const x=structuredClone(source);mutate(x);assert.throws(()=>validateInstitutionIdentityCohort(x));}
 const d=docs(),p=planInstitutionIdentities(source,d),first=institutionIdentityDigest(source,d,p,'one');
 assert.equal(first,institutionIdentityDigest(source,d,p,'one'));
 d.colleges.push({_id:new ObjectId(),name:'NID Ahmedabad',status:'draft',ownership:'Government'});
 const p2=planInstitutionIdentities(source,d),digest=institutionIdentityDigest(source,d,p2,'one');
 assert.notEqual(first,digest);
 d.colleges[0].ownership='Private';assert.notEqual(digest,institutionIdentityDigest(source,d,p2,'one'));
});
