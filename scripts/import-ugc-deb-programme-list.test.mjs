import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { ObjectId } from 'mongodb';
import { validateCrosswalk, planSourceRegistry, digestSourceRegistry, sourceManifest } from './import-ugc-deb-programme-list.mjs';

const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const input=read('data/verified/ugc-deb-july-2026-crosswalk.json');
const mkCollege=row=>({
 _id:new ObjectId(),name:row.name,cityName:row.city,stateName:row.state,status:'published',isDeleted:false,
 contact:{website:row.website},dataSourceNote:row.rankingSource?
  'Identity and ownership reviewed; NIRF '+row.rankingYear+' '+row.category+' #'+row.rank+' ('+row.sourceId+'): '+row.rankingSource+'. Ownership: '+row.ownershipSource+'. Other profile metrics not verified.':
  'Official institution identity ('+row.sourceId+'): '+row.governmentSource+'. Campus: '+row.locationSource+'. Rank and other metrics not verified.',
});
function completeDocs(){
 const c=validateCrosswalk(input);
 const colleges=[...c.matches.values()].map(x=>mkCollege(x.record));
 const proof=mkCollege(c.degree.proofInstitution);colleges.push(proof);
 const category={_id:new ObjectId(),slug:'management',status:'active',name:'Management'};
 const course={_id:new ObjectId(),slug:'mba',name:'Master of Business Administration (MBA)',category:category._id,categoryName:category.name,
  level:'Postgraduate',status:'published',isDeleted:false,durationMonths:24};
 return {registry:[],colleges,courses:[course],coursecategories:[category],
  collegecourses:[{_id:new ObjectId(),college:proof._id,course:course._id,courseName:'Master of Business Administration (MBA)',
   level:'Postgraduate',status:'active',provenance:{sourceId:'IR-M-U-1006',programmeSourceUrl:'https://iimbg.ac.in/programs/mba/'}}]};
}
const empty={registry:[],colleges:[],courses:[],coursecategories:[],collegecourses:[]};

test('exact reviewed crosswalk is pinned and checks 31 independently reviewed canonical institution identities',()=>{
 const checked=validateCrosswalk(input);
 assert.equal(checked.matches.size,31);
 assert.equal([...checked.matches.values()].reduce((a,c)=>a+c.sourceReferenceCount,0),372);
 const modified=structuredClone(input);modified.institutions[0].canonicalWebsite='https://wrong.example/';
 assert.throws(()=>validateCrosswalk(modified),/reviewed snapshot/);
});
test('2809 source-only registry docs are staged even with zero canonical data; no invented admissions, fee, duration, exam or canonical relations',()=>{
 const p=planSourceRegistry(empty);
 assert.deepEqual(p.summary,{sourceListings:2809,reviewedInstitutionCandidateRows:372,matchedPublishedInstitutionRows:0,
  reviewedGenericDegreeCandidateRows:144,matchedPublishedGenericDegreeRows:0,bothCanonicalReferencesRows:0,insert:2809,unchanged:0,conflicts:0});
 assert.equal(new Set(p.insert.map(r=>r._id)).size,2809);
 assert.equal(p.insert.flatMap(r=>r.sourceRows).length,2831);
 for(const r of p.insert){
  assert.equal(r.kind,'official-programme-listing-reference');
  assert.equal(r.academicYear,'2026-27');
  assert.equal(r.session,'July');
  assert.equal(r.sourceUrl,sourceManifest.sourceUrl);
  for(const key of ['durationMonths','durationLabel','admissionOpen','applicationDeadline','annualFee','examsAccepted','college','course','rank','institutionReferenceCollegeId','genericDegreeReferenceCourseId'])
   assert.equal(Object.hasOwn(r,key),false, key);
 }
});
test('canonical IDs are attached only when full identity and verified MBA relation proof exists',()=>{
 const docs=completeDocs(),p=planSourceRegistry(docs);
 assert.equal(p.summary.matchedPublishedInstitutionRows,372);
 assert.equal(p.summary.matchedPublishedGenericDegreeRows,144);
 assert.equal(p.summary.bothCanonicalReferencesRows,20);
 const mba=p.insert.find(r=>r.sourceRows.includes(1)); // English, not MBA.
 assert.equal(Object.hasOwn(mba,'genericDegreeReferenceCourseId'),false);
 for(const r of p.insert.filter(r=>r.genericDegreeReferenceCourseId)){
  assert.equal(r.programmeName.toUpperCase(),'MASTER OF BUSINESS ADMINISTRATION');
  assert.equal(r.levelSource,'PG');
  assert.equal(String(r.genericDegreeReferenceCourseId),String(docs.courses[0]._id));
 }
 const proof=docs.collegecourses[0];
 docs.collegecourses=[];
 assert.equal(planSourceRegistry(docs).summary.matchedPublishedGenericDegreeRows,0);
 docs.collegecourses=[{...proof,status:'archived'}];
 assert.equal(planSourceRegistry(docs).summary.matchedPublishedGenericDegreeRows,0);
});
test('exact source markers, URL, status and duplicate identity checks fail closed',()=>{
 const docs=completeDocs(),first=docs.colleges[0];
 const count=input.institutions[0].sourceReferenceCount;
 first.status='draft';
 assert.equal(planSourceRegistry(docs).summary.matchedPublishedInstitutionRows,372-count);
 first.status='published';first.contact.website='https://malicious.example/';
 assert.equal(planSourceRegistry(docs).summary.matchedPublishedInstitutionRows,372-count);
 first.contact.website=input.institutions[0].canonicalWebsite;
 first.dataSourceNote='unsourced';
 assert.equal(planSourceRegistry(docs).summary.matchedPublishedInstitutionRows,372-count);
 const clean=completeDocs();
 clean.colleges.push({...clean.colleges[0],_id:new ObjectId(),status:'archived'});
 assert.equal(planSourceRegistry(clean).summary.matchedPublishedInstitutionRows,372-count);
});
test('separate modes for the same institution/title remain separate registry references',()=>{
 const p=planSourceRegistry(empty);
 const modes=new Map();
 for(const r of p.insert){
  const key=JSON.stringify([r.institutionName,r.state,r.programmeName,r.levelSource]);
  modes.set(key,[...(modes.get(key)??[]),r]);
 }
 const dual=[...modes.values()].find(rs=>new Set(rs.map(r=>r.studyModeSource)).size>1);
 assert.ok(dual);
 assert.equal(new Set(dual.map(r=>r._id)).size,dual.length);
});
test('duplicate registry replay is no-op; conflicts preserved; digest changes with identity drift',()=>{
 const docs=completeDocs(),p=planSourceRegistry(docs);
 const d=digestSourceRegistry(docs,p,'admissionssathi');
 const replay={...docs,registry:p.insert};
 const q=planSourceRegistry(replay);
 assert.equal(q.summary.insert,0);assert.equal(q.summary.unchanged,2809);
 const edited={...replay,registry:[{...replay.registry[0],programmeName:'Changed by operator'},...replay.registry.slice(1)]};
 const r=planSourceRegistry(edited);
 assert.equal(r.summary.conflicts,1);assert.equal(r.summary.insert,0);
 assert.notEqual(digestSourceRegistry(replay,q,'admissionssathi'),digestSourceRegistry(edited,r,'admissionssathi'));
 assert.notEqual(digestSourceRegistry(docs,p,'another-db'),d);
});

import { mkdtempSync, rmSync, readFileSync as readBackup } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { runSourceRegistry, COLLECTION } from './import-ugc-deb-programme-list.mjs';

/** Transaction-shaped fixture: exercises the CLI's guardrails, not MongoDB itself. */
function fakeDb(initial){
 const docs={...initial,[COLLECTION]:[...initial.registry]};let active=false,commits=0,aborts=0,staged=[],writeCalls=[];
 const session={
  startTransaction(){assert.equal(active,false);active=true;},
  inTransaction:()=>active,
  async abortTransaction(){aborts++;active=false;staged=[];},
  async commitTransaction(){commits++;assert.equal(active,true);docs[COLLECTION].push(...staged);active=false;},
 };
 const db={collection(name){return {
  find(query){const selected=query?._id?.$in?docs[name].filter(r=>query._id.$in.includes(r._id)):docs[name];
   const cursor={sort(){return cursor;},async toArray(){return [...selected];}};return cursor;},
  async insertMany(rows,args){assert.equal(name,COLLECTION);assert.equal(args.session,session);assert.equal(active,true);
   writeCalls.push(name);staged=[...rows];return {insertedCount:rows.length};}
 };}};
 return {db,session,docs,metrics:()=>({commits,aborts,writeCalls})};
}
test('transaction workflow dry-run creates no data, refuses drift, and verifies only additive registry insert with private backup',async()=>{
 const m=fakeDb(completeDocs());
 const dry=await runSourceRegistry({db:m.db,session:m.session,database:'fixture'});
 assert.equal(dry.mode,'dry-run');assert.equal(dry.insert,2809);
 assert.deepEqual(m.metrics(),{commits:0,aborts:1,writeCalls:[]});
 const folder=mkdtempSync(join(tmpdir(),'ugc-registry-fixture-'));
 try{
  const backupDir=join(folder,'new-backup');
  await assert.rejects(runSourceRegistry({db:m.db,session:m.session,database:'fixture',apply:true,expectDigest:'0'.repeat(64),backupDir}),/plan changed/);
  assert.equal(m.metrics().writeCalls.length,0);
  const result=await runSourceRegistry({db:m.db,session:m.session,database:'fixture',apply:true,expectDigest:dry.digest,backupDir});
  assert.equal(result.verifiedInserted,true);
  assert.deepEqual(m.metrics().writeCalls,[COLLECTION]);
  assert.equal(m.docs[COLLECTION].length,2809);
  assert.equal(JSON.parse(readBackup(join(backupDir,'registry-before.ejson'),'utf8')).length,0);
  const replay=await runSourceRegistry({db:m.db,session:m.session,database:'fixture'});
  assert.equal(replay.insert,0);
  assert.equal(replay.unchanged,2809);
  assert.equal(m.metrics().commits,1);
 }finally{rmSync(folder,{recursive:true,force:true});}
});
