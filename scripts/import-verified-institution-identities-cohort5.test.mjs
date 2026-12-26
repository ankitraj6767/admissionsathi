import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId, BSON } from 'mongodb';
import { validateInstitutionIdentityCohort, planInstitutionIdentities, institutionIdentityDigest } from './import-verified-institution-identities.mjs';
import { validateNongovernmentInstitutionIdentityCohort, planNongovernmentInstitutionIdentities } from './import-verified-nongovernment-institution-identities.mjs';
const read=file=>JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8'));
const cohorts=[1,2,3,4,5].map(n=>read('official-institution-identities-'+n+'.json'));
const source=cohorts[4],privateSource=read('official-nongovernment-institution-identities-1.json');
const docs=()=>({states:[],cities:[],colleges:[],rankings:[],coursecategories:['engineering','medical'].map(slug=>({_id:new ObjectId(),name:slug,slug,status:'active'}))});
test('15 distinct public identities: seven IISERs and eight state/central agricultural and allied universities',()=>{
 const rows=validateInstitutionIdentityCohort(source).institutions;
 assert.equal(rows.length,15);
 assert.equal(rows.filter(r=>r.category==='Science'&&r.categorySlug===null).length,7);
 assert.equal(rows.filter(r=>r.category==='University'&&r.categorySlug===null).length,8);
 assert.equal(rows.find(r=>r.sourceId==='issuer-iiser-kolkata').city,'Mohanpur');
 assert.equal(rows.find(r=>r.sourceId==='issuer-iiser-thiruvananthapuram').city,'Vithura');
 assert.equal(rows.find(r=>r.sourceId==='issuer-iiser-berhampur').city,'Laudigam');
 const p=planInstitutionIdentities(source,docs());
 assert.equal(p.planned.colleges.length,15);
 for(const row of p.planned.colleges){
  assert.equal(row.ownership,'Government');assert.equal(row.status,'published');assert.equal(row.isVerified,false);
  assert.deepEqual(row.ranking,{});assert.deepEqual(row.feeRange,{currency:'INR'});assert.deepEqual(row.approvals,[]);assert.deepEqual(row.accreditation,[]);
  assert.deepEqual(row.categories,[]);assert.deepEqual(row.courses,[]);assert.deepEqual(row.placement,{topRecruiters:[]});
 }
});
test('five government and existing private/deemed manifests coexist and rerun is idempotent, no static identity overwrite',()=>{
 const d=docs();
 for(const cohort of cohorts){
  const before=BSON.EJSON.stringify(d),p=planInstitutionIdentities(cohort,d);
  assert.equal(p.skipped.length,0);assert.equal(p.planned.colleges.length,cohort.institutions.length);assert.equal(BSON.EJSON.stringify(d),before);
  for(const k of ['states','cities','colleges'])d[k].push(...p.planned[k]);
 }
 assert.equal(d.colleges.length,82);
 validateNongovernmentInstitutionIdentityCohort(privateSource);
 const p=planNongovernmentInstitutionIdentities(privateSource,d);assert.equal(p.skipped.length,0);assert.equal(p.planned.colleges.length,19);
 for(const k of ['states','cities','colleges'])d[k].push(...p.planned[k]);
 assert.equal(d.colleges.length,101);
 for(const cohort of cohorts)assert.equal(planInstitutionIdentities(cohort,d).planned.colleges.length,0);
});
test('preserve old UAS domain canonical and legacy source, IISER published or archived alias, site subdomain and rank conflicts',()=>{
 const d=docs();
 d.colleges.push({_id:new ObjectId(),name:'IISER Kolkata',status:'archived',isDeleted:true});
 d.colleges.push({_id:new ObjectId(),name:'Old Dharwad',contact:{website:'https://www.uasd.in/legacy'}});
 d.colleges.push({_id:new ObjectId(),name:'Editor site',contact:{website:'https://web.iisermohali.ac.in/'}});
 d.colleges.push({_id:new ObjectId(),name:'Other draft',dataSourceNote:'Official institution identity (issuer-birsa-agricultural-university): old evidence'});
 d.rankings.push({_id:new ObjectId(),collegeName:'RLBCAU'});
 const before=BSON.EJSON.stringify(d),p=planInstitutionIdentities(source,d);
 assert.equal(p.planned.colleges.length,10);assert.equal(p.skipped.length,5);assert.equal(BSON.EJSON.stringify(d),before);
});
test('fail closed for changed government evidence, name/alias, campus or source field; digest binds snapshot + target',()=>{
 for(const change of [
  x=>{x.institutions[0].rank=8;},
  x=>{x.institutions[1].city='Kolkata';},
  x=>{x.institutions[4].ownership='Private';},
  x=>{x.institutions[5].governmentSource='https://evil.example/';},
  x=>{x.institutions[7].categorySlug='agriculture';},
  x=>{x.institutions[1]=structuredClone(x.institutions[0]);},
 ]){const x=structuredClone(source);change(x);assert.throws(()=>validateInstitutionIdentityCohort(x));}
 const d=docs(),p=planInstitutionIdentities(source,d),digest=institutionIdentityDigest(source,d,p,'one');
 assert.equal(digest,institutionIdentityDigest(source,d,p,'one'));assert.notEqual(digest,institutionIdentityDigest(source,d,p,'two'));
 d.colleges.push({_id:new ObjectId(),name:'JNKVV',status:'draft'});
 assert.notEqual(digest,institutionIdentityDigest(source,d,planInstitutionIdentities(source,d),'one'));
});
