import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync,mkdtempSync,mkdirSync,rmSync,statSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { ObjectId } from 'mongodb';
import { COLLECTION,reviewedProfiles,validateReviewedReferences,planNmcPgReferences,digestNmcPgReferences,runNmcPgReferences } from './import-nmc-pg-programme-references.mjs';
const read=path=>JSON.parse(readFileSync(new URL('../'+path,import.meta.url),'utf8'));
const makeCollege=i=>({_id:new ObjectId(),name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker});
function completeDocs(){return {registry:[],colleges:reviewedProfiles.map(g=>makeCollege(g.identity)),courses:[],coursecategories:[],collegecourses:[]};}

test('only the pinned 105-row exact profile subset, independently reconciled against the full 10,476-row NMC matrix',()=>{
 const profile=read('data/verified/nmc-pg-profile-evidence-2026-27.json'),matrix=read('data/verified/nmc-pg-programme-matrix-2026-27.json');
 assert.equal(validateReviewedReferences(profile,matrix).profiles.length,5);
 const mutated=structuredClone(profile);mutated.profiles[0].rows[0].seats++;
 assert.throws(()=>validateReviewedReferences(mutated,matrix),/digest differs/);
 const changed=structuredClone(matrix);changed.records[0][5]++;
 assert.throws(()=>validateReviewedReferences(profile,changed),/digest differs/);
});
test('105 source-reference drafts, exact college anchors, no canonical Course/CollegeCourse fields',()=>{
 const docs=completeDocs(),p=planNmcPgReferences(docs);
 assert.deepEqual(p.summary,{reviewedProfiles:5,reviewedSourceRows:105,matchedProfiles:5,matchedSourceRows:105,exactPublishedCourseReviewCandidates:0,insert:105,unchanged:0,conflicts:0,ready:true});
 assert.equal(new Set(p.insert.map(r=>r._id)).size,105);
 for(const row of p.insert){
  assert.equal(row.reviewState,'draft');assert.equal(row.approvedIntakeAsOf,'2026-11-06');
  assert.equal(row.sourceUrl,'https://nmc.org.in/whats-new/download/1884');
  assert.ok(row.approvedIntakeSnapshot>0&&row.sourcePdfPage>=8&&row.sourcePdfPage<=231);
  assert.ok(docs.colleges.some(c=>String(c._id)===String(row.institutionReferenceCollegeId)));
  for(const field of ['totalSeats','annualFee','totalFee','admissionOpen','examsAccepted','studyMode','durationMonths','durationLabel','course','college','courseId','status','applicationDeadline'])
   assert.equal(Object.hasOwn(row,field),false,field);
 }
});
test('all five identities mandatory, every stale/ambiguous/similar campus fails closed',()=>{
 for(const change of [{status:'draft'},{isDeleted:true},{ownership:'Other'},{cityName:'Other city'},{contact:{website:'https://example.invalid/'}},{dataSourceNote:'not source verified'}]){
  const docs=completeDocs();Object.assign(docs.colleges[0],change);const p=planNmcPgReferences(docs);
  assert.equal(p.summary.ready,false);assert.equal(p.summary.insert,78);assert.equal(p.blockedProfiles.length,1);
 }
 const duplicate=completeDocs();duplicate.colleges.push({...duplicate.colleges[0],_id:new ObjectId(),status:'archived'});
 assert.equal(planNmcPgReferences(duplicate).summary.ready,false);
 const noProfiles={...completeDocs(),colleges:[]};const p=planNmcPgReferences(noProfiles);
 assert.equal(p.summary.insert,0);assert.equal(p.blockedProfiles.length,5);
});
test('exact published medical postgraduate course candidates are review-only, never linked or fabricated',()=>{
 const docs=completeDocs(),r=reviewedProfiles[0].rows.find(r=>r.type==='Broad Speciality');
 const cat={_id:new ObjectId(),name:'Medical',slug:'medical',status:'active'};
 const c={_id:new ObjectId(),name:r.programme,slug:'review-only-exact-title',category:cat._id,categoryName:cat.name,level:'Postgraduate',status:'published',isDeleted:false};
 docs.coursecategories=[cat];docs.courses=[c];
 docs.collegecourses=[{_id:new ObjectId(),college:docs.colleges[0]._id,course:c._id,status:'inactive'}];
 const plan=planNmcPgReferences(docs);
 assert.ok(plan.summary.exactPublishedCourseReviewCandidates>0);
 assert.ok(plan.courseReviewCandidates.some(x=>x.sourceSerial===r.serial&&x.existingRelations===1&&x.existingActiveRelations===0));
 assert.equal(plan.insert.some(x=>Object.hasOwn(x,'courseReferenceCourseId')),false);
 for(const change of [{name:r.programme.toLowerCase()},{level:'Undergraduate'},{status:'draft'},{isDeleted:true}]){
  docs.courses=[{...c,...change}];assert.equal(planNmcPgReferences(docs).summary.exactPublishedCourseReviewCandidates,0);
 }
 docs.courses=[c,{...c,_id:new ObjectId(),status:'archived'}];assert.equal(planNmcPgReferences(docs).summary.exactPublishedCourseReviewCandidates,0);
});
test('exact replay is no-op; conflicts and unexpected edition records never overwritten; digest binds database and identity drift',()=>{
 const docs=completeDocs(),plan=planNmcPgReferences(docs),digest=digestNmcPgReferences(docs,plan,'admissionssathi');
 assert.notEqual(digest,digestNmcPgReferences(docs,plan,'other'));
 const replay={...docs,registry:plan.insert};const p=planNmcPgReferences(replay);
 assert.equal(p.summary.unchanged,105);assert.equal(p.summary.insert,0);assert.equal(p.summary.ready,true);
 const altered={...replay,registry:[{...replay.registry[0],approvedIntakeSnapshot:0},...replay.registry.slice(1)]};
 assert.equal(planNmcPgReferences(altered).summary.ready,false);
 const unexpected={...replay,registry:[...replay.registry,{_id:'nmc-pg-2026-11-06:999999'}]};
 assert.equal(planNmcPgReferences(unexpected).summary.conflicts,1);
 const otherEdition={...replay,registry:[...replay.registry,{_id:'nmc-pg-2027-01-01:1'}]};
 assert.equal(planNmcPgReferences(otherEdition).summary.ready,true);
 docs.colleges[0].status='draft';assert.notEqual(digest,digestNmcPgReferences(docs,planNmcPgReferences(docs),'admissionssathi'));
});

function fakeDb(docs){
 const state={...docs,registry:[...docs.registry]},calls=[];
 const session={active:false,startTransaction(){calls.push('begin');this.active=true;},inTransaction(){return this.active;},
  async abortTransaction(){calls.push('abort');this.active=false;},async commitTransaction(){calls.push('commit');this.active=false;}};
 const db={collection(name){const key=name===COLLECTION?'registry':name;return {
  find(){return {sort(){return {toArray:async()=>state[key]};}};},
  async insertMany(rows,opts){assert.equal(name,COLLECTION);assert.equal(opts.session,session);assert.equal(opts.ordered,true);
   calls.push('insert');state.registry.push(...rows);return {insertedCount:rows.length};}
 };}};
 return {state,calls,session,db};
}
test('dry-run aborts; mismatched digest and blocked profile never insert; apply requires fresh private backup, commits once, verifies replay',async()=>{
 const f=fakeDb(completeDocs()),base={db:f.db,session:f.session,database:'admissionssathi'};
 const preview=await runNmcPgReferences(base);
 assert.equal(preview.mode,'dry-run');assert.equal(preview.ready,true);
 assert.deepEqual(f.calls,['begin','abort']);
 const parent=mkdtempSync(join(tmpdir(),'nmc-pg-import-test-'));
 try{
  await assert.rejects(runNmcPgReferences({...base,apply:true,expectDigest:'0'.repeat(64),backupDir:join(parent,'wrong')}),/plan changed/);
  assert.equal(f.calls.includes('insert'),false);
  mkdirSync(join(parent,'existing'));
  await assert.rejects(runNmcPgReferences({...base,apply:true,expectDigest:preview.digest,backupDir:join(parent,'existing')}),/EEXIST/);
  assert.equal(f.calls.includes('insert'),false);
  const valid=await runNmcPgReferences({...base,apply:true,expectDigest:preview.digest,backupDir:join(parent,'backup')});
  assert.equal(valid.verifiedInserted,true);assert.equal(f.state.registry.length,105);
  assert.deepEqual(f.calls.slice(-3),['begin','insert','commit']);
  assert.equal(statSync(join(parent,'backup')).mode&0o777,0o700);
  assert.equal(statSync(join(parent,'backup','registry-before.ejson')).mode&0o777,0o600);
  assert.equal(JSON.parse(readFileSync(join(parent,'backup','planned-insert-ids.json'),'utf8')).length,105);
  const replay=await runNmcPgReferences(base);assert.equal(replay.unchanged,105);
  const blocked=fakeDb({...completeDocs(),colleges:[]}),bad={db:blocked.db,session:blocked.session,database:'admissionssathi'};
  const dry=await runNmcPgReferences(bad);assert.equal(dry.ready,false);
  await assert.rejects(runNmcPgReferences({...bad,apply:true,expectDigest:dry.digest,backupDir:join(parent,'blocked')}),/All five exact profiles/);
  assert.equal(blocked.calls.includes('insert'),false);
 }finally{rmSync(parent,{recursive:true,force:true});}
});
test('reviewed original CMC display alias and comma marker work identically in importer; spoof and duplicate fail closed',()=>{
 const docs=completeDocs(),c=docs.colleges[0];
 c.name='Christian Medical College, Vellore';
 c.dataSourceNote='Identity and website reviewed; NIRF 2025 Medical rank #3 (IR-D-C-45654), https://www.nirfindia.org/Rankings/2025/MedicalRanking.html. Ownership: reviewed.';
 assert.equal(planNmcPgReferences(docs).summary.ready,true);
 for(const changed of [{name:'Christian Medical College Vellore'},{dataSourceNote:c.dataSourceNote.replace('.html.','.html.evil')},{dataSourceNote:c.dataSourceNote+' Demo seeded content'},{ownership:'Government'}]){
  assert.equal(planNmcPgReferences({...docs,colleges:[{...c,...changed},...docs.colleges.slice(1)]}).summary.ready,false);
 }
 const aliasDuplicate={...c,_id:new ObjectId(),dataSourceNote:'unverified'};
 assert.equal(planNmcPgReferences({...docs,colleges:[...docs.colleges,aliasDuplicate]}).summary.ready,false);
});
