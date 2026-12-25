import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,mkdtempSync,rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ObjectId, BSON } from 'mongodb';
import {backupCollegeSnapshot} from './import-verified-colleges.mjs';
import {planInstitutionIdentities,validateInstitutionIdentityCohort} from './import-verified-institution-identities.mjs';
import {validateNongovernmentInstitutionIdentityCohort,planNongovernmentInstitutionIdentities,nongovernmentInstitutionIdentityDigest} from './import-verified-nongovernment-institution-identities.mjs';
const load=file=>JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8'));
const source=load('official-nongovernment-institution-identities-1.json');
const government=[1,2,3].map(i=>load('official-institution-identities-'+i+'.json'));
const ranked=['nirf-2025-cohort.json',...Array.from({length:4},(_,i)=>'nirf-2025-cohort-'+(i+2)+'.json')].flatMap(file=>load(file).institutions);
const docs=()=>({states:[],cities:[],coursecategories:['medical','engineering'].map(slug=>({_id:new ObjectId(),slug,name:slug,status:'active'})),colleges:[],rankings:[]});

test('separate strict UGC classification adds 17 private and 2 deemed university identities, no numeric rankings or claims',()=>{
 const validated=validateNongovernmentInstitutionIdentityCohort(source);
 assert.equal(validated.institutions.length,19);
 assert.equal(new Set(validated.institutions.map(r=>r.state)).size,12);
 assert.equal(validated.institutions.filter(r=>r.ownership==='Private').length,17);
 assert.equal(validated.institutions.filter(r=>r.ownership==='Deemed').length,2);
 const p=planNongovernmentInstitutionIdentities(source,docs());
 assert.equal(p.planned.colleges.length,19);assert.equal(p.planned.rankings,undefined);
 for(const c of p.planned.colleges){
   assert.deepEqual(c.ranking,{});assert.deepEqual(c.feeRange,{currency:'INR'});assert.deepEqual(c.approvals,[]);assert.deepEqual(c.categories,[]);assert.deepEqual(c.courses,[]);assert.deepEqual(c.accreditation,[]);
   assert.equal(c.isVerified,false);assert.equal(c.status,'published');assert.equal(c.isSponsored,false);
   assert.ok(c.dataSourceNote.endsWith('Rank and other metrics not verified.'));
   const evidence=validated.institutions.find(r=>r.name===c.name);
   assert.equal(c.ownership,evidence.ownership);
   assert.ok(evidence.governmentSource.includes(c.ownership==='Private'?'Consolidated_List_Private_Universities':'Consolidated-Deemed-Universities-List'));
 }
});
test('separate importer cannot reinterpret government or ranked data and protection across all prior 236 exact identities',()=>{
 for(const prior of government){
  assert.throws(()=>validateNongovernmentInstitutionIdentityCohort(prior));
  assert.equal(validateInstitutionIdentityCohort(prior).institutions.length,prior.institutions.length);
 }
 assert.throws(()=>validateInstitutionIdentityCohort(source));
 const all=[...government.flatMap(c=>c.institutions),...ranked,...source.institutions];
 assert.equal(all.length,255);assert.equal(new Set(all.map(r=>r.sourceId)).size,255);
 const normalize=s=>s.toLowerCase().replace(/[^a-z0-9]/g,'');
 assert.equal(new Set(source.institutions.map(r=>normalize(r.name))).size,19);
 const d=docs();
 for(const cohort of government){
  const p=planInstitutionIdentities(cohort,d);
  for(const k of ['states','cities','colleges'])d[k].push(...p.planned[k]);
 }
 for(const r of ranked)d.colleges.push({_id:new ObjectId(),name:r.name,contact:{website:r.website},status:'published'});
 const before=BSON.EJSON.stringify(d,{relaxed:false}),p=planNongovernmentInstitutionIdentities(source,d);
 assert.equal(p.skipped.length,0);assert.equal(p.planned.colleges.length,19);
 assert.equal(BSON.EJSON.stringify(d,{relaxed:false}),before);
 for(const k of ['states','cities','colleges'])d[k].push(...p.planned[k]);
 assert.equal(d.colleges.length,255);
 assert.equal(planNongovernmentInstitutionIdentities(source,d).planned.colleges.length,0);
});
test('exact name/alias, official and independently reviewed legacy domain, ranking conflict and exact marker protect arbitrary editor records',()=>{
 const d=docs();
 d.colleges.push({_id:new ObjectId(),name:'Royal Global University',status:'draft',isDeleted:true,ownership:'Government'});
 d.colleges.push({_id:new ObjectId(),name:'Editor record',contact:{website:'https://www.nirmauni.ac.in/other'}});
 d.colleges.push({_id:new ObjectId(),name:'Editor legacy record',contact:{website:'https://www.ushamartinuniversity.com/other'}});
 d.rankings.push({_id:new ObjectId(),collegeName:'Vignan University'});
 d.colleges.push({_id:new ObjectId(),name:'Other identity',dataSourceNote:'Official institution identity (issuer-private-krea-university): previous note'});
 const before=BSON.EJSON.stringify(d,{relaxed:false}),p=planNongovernmentInstitutionIdentities(source,d);
 assert.equal(p.skipped.length,5);assert.equal(p.planned.colleges.length,14);
 assert.equal(BSON.EJSON.stringify(d,{relaxed:false}),before);
});
test('refuses unsupported types, altered sources, changed campuses, unsupported rank, fields or duplicate rows',()=>{
 for(const mutate of [
  d=>{d.institutions[0].ownership='Government';},
  d=>{d.institutions[0].ownership='Deemed';},
  d=>{d.institutions[0].governmentSource='https://www.ugc.gov.in/fake.pdf';},
  d=>{d.institutions[0].website='https://krea.edu.in.fake.example/';},
  d=>{d.institutions[0].city='Chennai';},
  d=>{d.institutions[0].categorySlug='engineering';},
  d=>{d.institutions[0].rank=1;},
  d=>{d.institutions[0].aliases.push('Unknown Campus');},
  d=>{d.institutions[1]=structuredClone(d.institutions[0]);},
 ]){const d=structuredClone(source);mutate(d);assert.throws(()=>validateNongovernmentInstitutionIdentityCohort(d))}
 const e=docs();e.states.push({_id:new ObjectId(),name:'Haryana',slug:'haryana',code:'HR',status:'inactive'});
 assert.throws(()=>planNongovernmentInstitutionIdentities(source,e),/State identity needs review/);
});
test('keeps same-name Ara in different states separate, and exact source scope for multi-campus institutions',()=>{
 const d=docs(),bihar={_id:new ObjectId(),name:'Bihar',slug:'bihar',code:'BR',status:'active'};
 d.states.push(bihar);d.cities.push({_id:new ObjectId(),name:'Ara',slug:'ara',state:bihar._id,status:'active'});
 const p=planNongovernmentInstitutionIdentities(source,d);
 const ara=p.planned.cities.find(c=>c.name==='Ara');
 assert.ok(ara);assert.notEqual(ara.slug,'ara');assert.notEqual(String(ara.state),String(bihar._id));
 const azim=source.institutions.find(r=>r.name==='Azim Premji University');
 assert.equal(azim.city,'Bengaluru');assert.match(azim.locationNote,/Other state campuses are not represented/);
 const smu=source.institutions.find(r=>r.name==='Sikkim Manipal University');
 assert.match(smu.locationNote,/Tadong listed institutional location only/);
 assert.ok(!source.institutions.some(r=>r.name.includes('Jindal')));
});
test('review digest binds target DB, cohort, editor ownership snapshot and exclusive verified backup',()=>{
 const d=docs();d.colleges.push({_id:new ObjectId(),name:'Editor record',ownership:'Private',status:'draft'});
 const p=planNongovernmentInstitutionIdentities(source,d),digest=nongovernmentInstitutionIdentityDigest(source,d,p,'preview');
 assert.equal(digest,nongovernmentInstitutionIdentityDigest(source,d,p,'preview'));
 assert.notEqual(digest,nongovernmentInstitutionIdentityDigest(source,d,p,'other'));
 d.colleges[0].ownership='Deemed';
 assert.notEqual(digest,nongovernmentInstitutionIdentityDigest(source,d,planNongovernmentInstitutionIdentities(source,d),'preview'));
 const folder=mkdtempSync(join(tmpdir(),'nongovernment-identity-test-'));
 try{
  assert.equal(backupCollegeSnapshot(folder,'preview',d,digest).length,5);
  assert.equal(String(BSON.EJSON.parse(readFileSync(join(folder,'colleges.ejson'),'utf8'),{relaxed:false})[0]._id),String(d.colleges[0]._id));
  assert.throws(()=>backupCollegeSnapshot(folder,'preview',d,digest),/EEXIST/);
 }finally{rmSync(folder,{recursive:true,force:true})}
});
