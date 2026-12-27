import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {preparedUgcCandidates,parseUgcExactPreviewArgs,selectUgcExactSourceReview,ugcExactSourcePreview} from './import-ugc-registry-identities.mjs';
import * as browserPolicy from '../src/lib/admin/ugc-intake-preview.ts';
const {getUgcIntakeSourceReview,makeUgcIntakePreview}=browserPolicy.default??browserPolicy;
const {candidates,sourceOnly}=preparedUgcCandidates();
const selected=candidates.find(c=>c.row.kind==='college');
const review=selectUgcExactSourceReview(selected.row.kind,selected.row.sourceId);
const args=['--source-kind='+review.row.kind,'--source-id='+review.row.sourceId];
const docs={colleges:[],rankings:[],states:[{_id:'private-state-id',name:selected.city.state,status:'active'}],cities:[{_id:'private-city-id',name:selected.city.city,stateName:selected.city.state,state:'private-state-id',status:'active'}]};

test('exact tuple only, mutually exclusive offline or explicit DB, no apply/mixed/duplicate flags',()=>{
  assert.deepEqual(parseUgcExactPreviewArgs([...args,'--validate-only']),{kind:review.row.kind,sourceId:review.row.sourceId,database:undefined,validateOnly:true});
  assert.equal(parseUgcExactPreviewArgs([...args,'--database=test']).validateOnly,false);
  for(const flags of [
    [...args,'--apply','--database=test'],[...args,'--validate-only','--apply'],
    [...args,'--validate-only','--database=test'],[...args],['--source-kind=college','--validate-only'],
    [...args,'--source-kind=college','--validate-only'],[...args,'--limit=1','--validate-only'],
    [...args,'--expect-digest='+'a'.repeat(64),'--validate-only'],[...args,'--backup-dir=/tmp','--validate-only'],
    ['--source-kind=university',args[1],'--validate-only'],
    ['--source-kind=college','--source-id='+review.row.name,'--validate-only'],
  ])assert.throws(()=>parseUgcExactPreviewArgs(flags));
});
test('offline exact handoff matches admin snapshot digest byte-for-byte; no canonical IDs or DB check claim',()=>{
  const report=ugcExactSourcePreview(review);
  const admin=makeUgcIntakePreview(getUgcIntakeSourceReview(review.row.kind,review.row.sourceId),null);
  assert.deepEqual(report.handoff,admin.handoff);
  assert.equal(report.handoff.source.sourceId,review.row.sourceId);
  assert.equal(report.handoff.sourcePolicy.candidate.city,selected.city.city);
  assert.match(report.handoff.sourceDigest,/^[a-f0-9]{64}$/);
  assert.equal(report.collisionReview.state,'not_checked');
  assert.equal(report.collisionSnapshotComplete,false);
  assert.equal(report.collisionReview.reviewDigest,null);
  assert.equal(report.readOnly,true);
  const blocked=sourceOnly[0],kind=blocked.sourceId.startsWith('ugc-college-')?'college':'university';
  const blockedReport=ugcExactSourcePreview(selectUgcExactSourceReview(kind,blocked.sourceId));
  assert.equal(blockedReport.collisionReview.state,'source_only');assert.equal(blockedReport.collisionReview.blocker,blocked.reason);assert.equal(blockedReport.handoff.sourcePolicy.candidate,null);
});
test('synthetic collision scope review digest detects relevant change and withholds exact existing identity; report has no raw/private rows',()=>{
  const ready=ugcExactSourcePreview(review,{docs,database:'private-test-db'});
  assert.equal(ready.collisionReview.state,'reviewable');assert.equal(ready.collisionSnapshotComplete,true);
  assert.match(ready.collisionReview.reviewDigest,/^[a-f0-9]{64}$/);
  assert.equal(ready.handoff.sourceDigest,ugcExactSourcePreview(review).handoff.sourceDigest);
  const protectedDocs={...docs,colleges:[{_id:'secret-college-id',name:'editor-private-name',aliases:[selected.row.name],status:'archived',isDeleted:true,contact:{phone:'private-phone'}}]};
  const blocked=ugcExactSourcePreview(review,{docs:protectedDocs,database:'private-test-db'});
  assert.equal(blocked.collisionReview.state,'protected');assert.equal(blocked.collisionReview.blocker,'protected_existing_identity_or_ranking');
  assert.notEqual(ready.collisionReview.reviewDigest,blocked.collisionReview.reviewDigest);
  const text=JSON.stringify(blocked);
  for(const secret of ['private-test-db','private-state-id','private-city-id','secret-college-id','editor-private-name','private-phone','"aliases"','"docs"','"_id"'])assert(!text.includes(secret));
  const changed={...protectedDocs,colleges:[{...protectedDocs.colleges[0],viewCount:123,contact:{phone:'different private phone'}}]};
  assert.equal(ugcExactSourcePreview(review,{docs:changed,database:'private-test-db'}).collisionReview.reviewDigest,blocked.collisionReview.reviewDigest);
  assert.equal(ugcExactSourcePreview(review,{docs:null,database:'private-test-db'}).collisionReview.state,'unavailable');
  assert.equal(ugcExactSourcePreview(review,{docs:{...docs,colleges:Array(20001).fill({})},database:'private-test-db'}).collisionReview.state,'unavailable');
});
test('real CLI offline selector returns just one exact source and apply is rejected before any connection',()=>{
  const command=['--import','tsx','--conditions=react-server','scripts/import-ugc-registry-identities.mjs',...args];
  // No connection can be made: offline branch or pre-validation rejection.
  const env={...process.env,MONGODB_URI:'not-a-mongodb-uri'};
  const offline=spawnSync(process.execPath,[...command,'--validate-only'],{cwd:process.cwd(),env,encoding:'utf8'});
  assert.equal(offline.status,0,offline.stderr);
  const report=JSON.parse(offline.stdout);assert.deepEqual(report,ugcExactSourcePreview(review));
  const rejected=spawnSync(process.execPath,[...command,'--apply','--database=synthetic'],{cwd:process.cwd(),env,encoding:'utf8'});
  assert.notEqual(rejected.status,0);assert.match(rejected.stderr,/read-only/);assert(!rejected.stderr.includes('not-a-mongodb-uri'));assert.equal(rejected.stdout,'');
});
