/** Tests are exclusively disposable local Mongo replica set. No live URI is read. */
import { readFileSync, mkdtempSync, chmodSync, readdirSync, lstatSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { MongoClient, Collection, Db, BSON, MongoServerError } from 'mongodb';
import { preflightMccHistoricalImport, applyMccHistoricalImport } from './import-mcc-historical-rank-observations.mjs';
const manifest=readFileSync(process.env.MCC_SOURCE_MANIFEST||new URL('../data/verified/mcc-neetug-2026-round1-ranks.json',import.meta.url));
const names=['historicalrankcohorts','historicalrankobservations'];
let server,client,backupDir;
before(async()=>{
    if(!process.env.MONGOMS_SYSTEM_BINARY)throw new Error('Explicit verified disposable mongod binary required');
    backupDir=mkdtempSync(join(tmpdir(),'mcc-private-backup-'));chmodSync(backupDir,0o700);
    server=await MongoMemoryReplSet.create({replSet:{count:1,storageEngine:'wiredTiger',ip:'127.0.0.1',args:['--nounixsocket','--setParameter','diagnosticDataCollectionEnabled=false']},binary:{systemBinary:process.env.MONGOMS_SYSTEM_BINARY}});
    const local=server.getUri();assert.match(local,/mongodb:\/\/127\.0\.0\.1:/);
    client=new MongoClient(local,{serverSelectionTimeoutMS:5000});await client.connect();
});
after(async()=>{await client?.close();await server?.stop();if(backupDir)rmSync(backupDir,{recursive:true,force:true});});
const opts=r=>({reviewedPlanDigest:r.plan.planDigest,reviewedStateDigest:r.stateDigest,backupDir,exclusiveWriterConfirmed:true});
async function collections(db){return (await client.db(db).listCollections({},{nameOnly:true}).toArray()).map(x=>x.name).sort();}

test('reviewed absent schema import is atomic; exact output, strict validators, private backup and no unrelated write',async()=>{
    const db='historical_source_test';
    await client.db(db).collection('untouched_canary').insertOne({literal:'preserve'});
    const before=await preflightMccHistoricalImport(client,db,manifest);assert.equal(before.state.mode,'new_exact_schema');
    await assert.rejects(applyMccHistoricalImport(client,db,manifest,{...opts(before),reviewedStateDigest:'0'.repeat(64)}),/drifted/);
    assert.deepEqual(await collections(db),['untouched_canary']);
    const result=await applyMccHistoricalImport(client,db,manifest,opts(before));assert.equal(result.mode,'source_observations_added');
    assert.equal(result.observationCount,3296);assert.match(result.backupSha256,/^[a-f0-9]{64}$/);
    assert.deepEqual(await collections(db),[...names,'untouched_canary'].sort());
    assert.equal(await client.db(db).collection('untouched_canary').countDocuments(),1);
    const after=await preflightMccHistoricalImport(client,db,manifest);assert.equal(after.state.mode,'identical_existing');
    const [file]=readdirSync(backupDir);assert.equal(lstatSync(join(backupDir,file)).mode&0o077,0);
    const backup=BSON.EJSON.parse(readFileSync(join(backupDir,file),'utf8'),{relaxed:false});
    assert.equal(backup.state,'new_exact_schema');assert.deepEqual(backup.documents,{historicalrankcohorts:[],historicalrankobservations:[]});
    const identical=await applyMccHistoricalImport(client,db,manifest,opts(after));assert.equal(identical.mode,'identical_existing_no_write');
    assert.equal(readdirSync(backupDir).length,1);
    await assert.rejects(client.db(db).collection(names[1]).insertOne({...after.plan.observations[0],annualFee:1}),/validation/);
});
test('mismatched/partial schema refuses rather than modifying or reading unrelated records',async()=>{
    const db='historical_bad_shape';await client.db(db).createCollection(names[0]);
    await assert.rejects(preflightMccHistoricalImport(client,db,manifest),/schema differs/);
    assert.deepEqual(await collections(db),[names[0]]);
});
test('forced mid-transaction failure rolls back both newly created namespaces and rows',async()=>{
    const db='historical_abort_test';const r=await preflightMccHistoricalImport(client,db,manifest);
    const original=Collection.prototype.insertMany;let inserted=0;
    Collection.prototype.insertMany=async function(...args){const out=await original.apply(this,args);if(this.collectionName===names[1]&&this.dbName===db){inserted+=args[0].length;throw new MongoServerError({message:'PRIVATE_SENTINEL_NOT_IN_DIAGNOSTICS',code:112,errorLabels:['TransientTransactionError']});}return out;};
    try{await assert.rejects(applyMccHistoricalImport(client,db,manifest,opts(r)),error=>{assert.match(error.message,/transaction aborted/);assert.deepEqual(error.diagnostics,{stage:'insert_observation_batch',kind:'MongoServerError',code:112,transientTransactionError:true,unknownCommitResult:false,rollbackOutcome:'abort_returned'});assert.equal(JSON.stringify(error).includes('PRIVATE_SENTINEL_NOT_IN_DIAGNOSTICS'),false);return true;});}finally{Collection.prototype.insertMany=original;}
    assert.ok(inserted>0);assert.deepEqual(await collections(db),[]);
});
test('exact empty preprovisioned schema permits additive rows, then changed data refuses',async()=>{
    const db='historical_empty_test';const seed=await preflightMccHistoricalImport(client,db,manifest);
    // Test setup only: create exact empty schema with validators and indexes, no app records.
    const {historicalRankCohortValidator,historicalRankObservationValidator,historicalRankStorageIndexes}=await import('./historical-rank-observation-schema.mjs');
    for(const [i,n] of names.entries()){await client.db(db).createCollection(n,{validator:[historicalRankCohortValidator,historicalRankObservationValidator][i],validationLevel:'strict',validationAction:'error'});await client.db(db).collection(n).createIndexes(historicalRankStorageIndexes[n]);}
    const r=await preflightMccHistoricalImport(client,db,manifest);assert.equal(r.state.mode,'empty_exact_schema');assert.notEqual(r.stateDigest,seed.stateDigest);
    await assert.rejects(applyMccHistoricalImport(client,db,manifest,opts(seed)),/drifted/);
    const applied=await applyMccHistoricalImport(client,db,manifest,opts(r));assert.equal(applied.observationCount,3296);
    // Deliberate disposable corruption verifies drift refusal, not an importer mutation.
    await client.db(db).collection(names[1]).updateOne({sourceRowOrdinal:1},{$set:{lastObservedRank:1}});
    await assert.rejects(preflightMccHistoricalImport(client,db,manifest),/not the identical/);
});


test('sanitized create-stage code identifies failed DDL without raw messages or writes',async()=>{
    const db='historical_create_diagnostics_test';const r=await preflightMccHistoricalImport(client,db,manifest);
    const original=Db.prototype.createCollection;
    Db.prototype.createCollection=async function(name,...args){if(this.databaseName===db&&name===names[0])throw new MongoServerError({message:'PRIVATE_SENTINEL_ATLAS_RAW_ERROR',code:8000});return original.call(this,name,...args);};
    try{await assert.rejects(applyMccHistoricalImport(client,db,manifest,opts(r)),error=>{
        assert.match(error.message,/transaction aborted/);assert.equal(error.diagnostics.stage,'create_cohort_collection');assert.equal(error.diagnostics.code,8000);
        assert.equal(error.diagnostics.kind,'MongoServerError');assert.equal(JSON.stringify(error).includes('PRIVATE_SENTINEL_ATLAS_RAW_ERROR'),false);return true;
    });}finally{Db.prototype.createCollection=original;}
    assert.deepEqual(await collections(db),[]);
});
