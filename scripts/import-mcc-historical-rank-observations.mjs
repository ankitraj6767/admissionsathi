/** Additive, source-only importer; CLI defaults to offline dry run. No generic predictor writes. */
import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, lstatSync, openSync, writeFileSync, fsyncSync, closeSync } from 'node:fs';
import { isAbsolute, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { BSON } from 'mongodb';
const { EJSON } = BSON;
import { planMccHistoricalRankStorage, summarizeMccHistoricalRankStorage } from './mcc-historical-rank-storage-dry-run.mjs';
import { historicalRankCohortValidator, historicalRankObservationValidator, historicalRankStorageIndexes } from './historical-rank-observation-schema.mjs';
import { writeWindowsPrivateBackup } from './windows-private-source-backup.mjs';

const COHORT='historicalrankcohorts', ROWS='historicalrankobservations';
const NAMES=[COHORT,ROWS];
const validators={[COHORT]:historicalRankCohortValidator,[ROWS]:historicalRankObservationValidator};
const digest = text=>createHash('sha256').update(text).digest('hex');
const stable = value=>Array.isArray(value)?value.map(stable):value&&typeof value==='object'?Object.fromEntries(Object.keys(value).sort().map(k=>[k,stable(value[k])])):value;
const stableJson=value=>JSON.stringify(stable(EJSON.serialize(value,{relaxed:false})));
const equal=(a,b)=>stableJson(a)===stableJson(b);
class ReviewedImportError extends Error {}
const fail=message=>{throw new ReviewedImportError(message);};
// Privacy-preserving, bounded operation diagnostics. No driver message, URI, command payload, record or identity.
const driverKinds=new Set(['MongoServerError','MongoNetworkError','MongoNetworkTimeoutError','MongoServerSelectionError','MongoWriteConcernError','MongoBulkWriteError','MongoTransactionError','MongoAPIError','MongoCompatibilityError']);
function safeTransactionDiagnostics(stage,error,rollbackOutcome){
    const code=Number.isSafeInteger(error?.code)&&error.code>=0&&error.code<=100000?error.code:undefined;
    const kind=driverKinds.has(error?.name)?error.name:'OtherError';
    const label=name=>{try{return error?.hasErrorLabel?.(name)===true;}catch{return false;}};
    return Object.freeze({stage,kind,...(code===undefined?{}:{code}),transientTransactionError:label('TransientTransactionError'),unknownCommitResult:label('UnknownTransactionCommitResult'),rollbackOutcome});
}
function failWithDiagnostics(message,stage,error,rollbackOutcome){const e=new ReviewedImportError(message);e.diagnostics=safeTransactionDiagnostics(stage,error,rollbackOutcome);throw e;}

const options={maxTimeMS:12_000};
const formatDigest=/^[a-f0-9]{64}$/;
const stripId=({_id:_,...doc})=>doc;
const validId=doc=>doc?._id instanceof BSON.ObjectId;

function exactIndexes(indexes,name) {
    if(indexes.length!==historicalRankStorageIndexes[name].length+1)return false;
    const expected=[{name:'_id_',key:{_id:1},unique:undefined},...historicalRankStorageIndexes[name]];
    return expected.every(e=>{
        const i=indexes.find(i=>i.name===e.name);
        return i&&JSON.stringify(i.key)===JSON.stringify(e.key)&&(e.name==='_id_' || Boolean(i.unique)===Boolean(e.unique))&&
            Object.keys(i).every(k=>['v','key','name','ns','unique'].includes(k));
    });
}
async function topologyFingerprint(client,dbName) {
    const h=await client.db('admin').command({hello:1},options);
    // The first implementation supports replica sets only, rather than attempting cross-shard DDL.
    if(!h.setName||h.msg==='isdbgrid'||!h.isWritablePrimary||!Number.isInteger(h.logicalSessionTimeoutMinutes)||
       h.logicalSessionTimeoutMinutes<1||!Number.isInteger(h.maxWireVersion)||h.maxWireVersion<9||!Array.isArray(h.hosts)||!h.hosts.length)
        fail('Verified writable replica-set transaction prerequisites not met');
    return digest(stableJson({dbName,setName:h.setName,hosts:[...h.hosts].sort(),maxWireVersion:h.maxWireVersion}));
}
async function readState(db,plan) {
    const info={};const docs={};
    // Never inspect unrelated collections. A schema mismatch is rejected before reading rows.
    for(const name of NAMES){
        const found=await db.listCollections({name},{nameOnly:false,maxTimeMS:12_000}).toArray();
        if(found.length>1)fail('Ambiguous target namespace');
        if(!found.length){info[name]=null;docs[name]=[];continue;}
        const collection=found[0];const o=collection.options||{};
        if(collection.type!=='collection'||!equal(o.validator,validators[name])||o.validationLevel!=='strict'||o.validationAction!=='error'||
           Object.keys(o).some(k=>!['validator','validationLevel','validationAction'].includes(k)))fail('Target collection schema differs from exact reviewed schema');
        const indexes=await db.collection(name).listIndexes(options).toArray();
        if(!exactIndexes(indexes,name))fail('Target index set differs from exact reviewed indexes');
        if(!collection.info?.uuid)fail('Target collection UUID could not be verified');
        info[name]={collection,indexes};
        const limit=name===COHORT?2:plan.observations.length+1;
        docs[name]=await db.collection(name).find({}, {limit,maxTimeMS:12_000,sort:name===COHORT?{cohortKey:1}:{sourceRowOrdinal:1}}).toArray();
    }
    const present=NAMES.filter(n=>info[n]!==null).length;
    if(present===0)return {mode:'new_exact_schema',info,docs};
    if(present!==2)fail('Only one target namespace exists; no repair or partial import');
    if(!docs[COHORT].length&&!docs[ROWS].length)return {mode:'empty_exact_schema',info,docs};
    if(docs[COHORT].length!==1||docs[ROWS].length!==plan.observations.length||
       !validId(docs[COHORT][0])||!equal(stripId(docs[COHORT][0]),plan.cohort)||!docs[ROWS].every((r,i)=>validId(r)&&equal(stripId(r),plan.observations[i])))
        fail('Existing data is not the identical reviewed cohort; no overwrite, merge or repair');
    return {mode:'identical_existing',info,docs};
}
export async function preflightMccHistoricalImport(client,dbName,manifestBytes){
    if(typeof dbName!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,62}$/.test(dbName))fail('Explicit valid target database required');
    const plan=planMccHistoricalRankStorage(manifestBytes);
    const topology=await topologyFingerprint(client,dbName);
    const db=client.db(dbName,{readConcern:{level:'majority'},readPreference:'primary'});
    const state=await readState(db,plan);
    const stateDigest=digest(stableJson({planDigest:plan.planDigest,topology,mode:state.mode,metadata:state.info,
        cohortFingerprints:state.docs[COHORT].map(r=>r.cohortFingerprint),rowFingerprints:state.docs[ROWS].map(r=>r.observationFingerprint)}));
    return {plan,state,stateDigest,db};
}
function privateBackup(backupDir,state,plan,stateDigest){
    if(typeof backupDir!=='string'||!isAbsolute(backupDir))fail('An explicit absolute private backup directory is required');
    const body=EJSON.stringify({schemaVersion:1,kind:'PRE_ADDITIVE_SOURCE_IMPORT',sourceManifestSha256:plan.cohort.sourceManifestSha256,
        reviewedPlanDigest:plan.planDigest,reviewedStateDigest:stateDigest,targetNamespaces:NAMES,state:state.mode,metadata:state.info,documents:state.docs},{relaxed:false});
    const backupSha256=digest(body);
    const filename=`mcc-historical-source-${stateDigest}-${Date.now()}.ejson`;
    if(process.platform==='win32'){
        // Windows POSIX modes are not ACL protection: exact verified inherited DACL required before any byte is written.
        const actual=writeWindowsPrivateBackup(backupDir,filename,body);
        if(actual!==backupSha256)fail('Private Windows backup read-back digest mismatch');
        return actual;
    }
    const d=lstatSync(backupDir);const real=realpathSync(backupDir);
    if(!d.isDirectory()||d.isSymbolicLink()||resolve(backupDir)!==real||(d.mode&0o077)!==0||d.uid!==process.getuid?.())fail('Backup directory is not a verified owner-only directory');
    const path=join(real,filename);
    let fd;
    try {fd=openSync(path,'wx',0o600);writeFileSync(fd,body,'utf8');fsyncSync(fd);}
    finally{if(fd!==undefined)closeSync(fd);}
    // Actual read-back and exact digest verification; incomplete backup blocks import.
    const st=lstatSync(path);
    if(!st.isFile()||(st.mode&0o077)!==0||st.uid!==process.getuid?.()||digest(readFileSync(path,'utf8'))!==backupSha256)fail('Private backup read-back digest or permissions mismatch');
    let dirFd;try{dirFd=openSync(real,'r');fsyncSync(dirFd);}finally{if(dirFd!==undefined)closeSync(dirFd);}
    return backupSha256;
}
async function verifyInsideTransaction(db,session,plan,empty){
    const countC=await db.collection(COHORT).countDocuments({}, {session,maxTimeMS:12_000});
    const countR=await db.collection(ROWS).countDocuments({}, {session,maxTimeMS:12_000});
    if(empty){if(countC!==0||countR!==0)fail('Target is no longer empty inside transaction');return;}
    if(countC!==1||countR!==plan.observations.length)fail('Transaction count check failed');
    const c=await db.collection(COHORT).findOne({cohortKey:plan.cohort.cohortKey},{session,maxTimeMS:12_000});
    const rows=await db.collection(ROWS).find({cohortKey:plan.cohort.cohortKey},{session,sort:{sourceRowOrdinal:1},maxTimeMS:12_000}).toArray();
    if(!validId(c)||!equal(stripId(c),plan.cohort)||rows.length!==plan.observations.length||!rows.every((r,i)=>validId(r)&&equal(stripId(r),plan.observations[i])))fail('Transaction exact source read-back failed');
}
/** Explicit apply only. Operator must hold exclusive schema/data-writer access during apply; no automatic repair. */
export async function applyMccHistoricalImport(client,dbName,manifestBytes,{reviewedPlanDigest,reviewedStateDigest,backupDir,exclusiveWriterConfirmed}={}){
    if(exclusiveWriterConfirmed!==true||!formatDigest.test(reviewedPlanDigest||'')||!formatDigest.test(reviewedStateDigest||''))fail('Explicit reviewed plan/state digests and exclusive-writer confirmation required');
    const initial=await preflightMccHistoricalImport(client,dbName,manifestBytes);
    const {plan,state,db,stateDigest}=initial;
    if(plan.planDigest!==reviewedPlanDigest||stateDigest!==reviewedStateDigest)fail('Reviewed source or target state digest drifted');
    if(state.mode==='identical_existing')return {mode:'identical_existing_no_write',observationCount:plan.observations.length,planDigest:plan.planDigest};
    let backupSha256;try{backupSha256=privateBackup(backupDir,state,plan,stateDigest);}catch{fail('Verified private backup could not be completed; no import attempted');}
    const again=await preflightMccHistoricalImport(client,dbName,manifestBytes);
    if(again.stateDigest!==stateDigest)fail('Target drifted after backup; no import attempted');
    const session=client.startSession();let commitAttempted=false;let stage='start_transaction';
    try {
        // MongoDB permits explicit collection/index creation inside a replica-set transaction with local read concern.
        session.startTransaction({readConcern:{level:'local'},writeConcern:{w:'majority'},readPreference:'primary',maxCommitTimeMS:30_000});
        if(state.mode==='new_exact_schema'){
            for(const name of NAMES){
                stage=name===COHORT?'create_cohort_collection':'create_observation_collection';
                await db.createCollection(name,{validator:validators[name],validationLevel:'strict',validationAction:'error',session});
                stage=name===COHORT?'create_cohort_indexes':'create_observation_indexes';
                await db.collection(name).createIndexes(historicalRankStorageIndexes[name],{session});
            }
        }
        stage='verify_empty_in_transaction';await verifyInsideTransaction(db,session,plan,true);
        stage='insert_cohort';await db.collection(COHORT).insertOne({...plan.cohort},{session});
        // Bounded batches in a single transaction; no separate partial commits.
        for(let i=0;i<plan.observations.length;i+=500){
            stage='insert_observation_batch';await db.collection(ROWS).insertMany(plan.observations.slice(i,i+500).map(row=>({...row})),{session,ordered:true});
        }
        stage='verify_exact_in_transaction';await verifyInsideTransaction(db,session,plan,false);
        stage='commit_transaction';commitAttempted=true;await session.commitTransaction();
    } catch(error) {
        if(!commitAttempted){let rollbackOutcome='no_active_transaction';try{if(session.inTransaction()){await session.abortTransaction();rollbackOutcome='abort_returned';}}catch{failWithDiagnostics('Pre-commit rollback could not be confirmed; stop and inspect state read-only',stage,error,'unconfirmed');}
            failWithDiagnostics('Import failed before commit; transaction aborted; no automatic retry',stage,error,rollbackOutcome);}
        // A transient commit reply can be ambiguous. Never assume rollback or retry writes.
        failWithDiagnostics('Commit outcome may be uncertain; stop and verify read-only before any retry',stage,error,'not_attempted');
    } finally {await session.endSession();}
    let after;
    try {after=await preflightMccHistoricalImport(client,dbName,manifestBytes);}catch(error){failWithDiagnostics('Commit returned success but independent verification failed; do not retry or delete','postcommit_readback',error,'not_attempted');}
    if(after.state.mode!=='identical_existing')fail('Committed transaction could not be independently verified; do not retry or delete');
    return {mode:'source_observations_added',observationCount:plan.observations.length,planDigest:plan.planDigest,backupSha256};
}
function parseArgs(args){
    const out={};const flags=new Set(['--check-db','--apply','--exclusive-writer-confirmed']);
    const values=new Set(['--manifest','--database','--reviewed-plan-digest','--reviewed-state-digest','--backup-dir']);
    for(let i=0;i<args.length;i++){const a=args[i];if(a in out)fail('Duplicate CLI option');if(flags.has(a))out[a]=true;else if(values.has(a)&&args[i+1]&&!args[i+1].startsWith('--'))out[a]=args[++i];else fail('Unknown or missing CLI option');}
    if(!out['--manifest']||out['--check-db']&&out['--apply'])fail('Specify manifest and only one operating mode');
    if(!out['--apply']&&(['--reviewed-plan-digest','--reviewed-state-digest','--backup-dir','--exclusive-writer-confirmed'].some(k=>k in out)))fail('Apply-only options require --apply');
    if(!out['--apply']&&!out['--check-db']&&out['--database'])fail('Offline mode must not specify a database');
    if((out['--apply']||out['--check-db'])&&!out['--database'])fail('Connected mode requires --database');
    if(out['--apply']&&(!out['--exclusive-writer-confirmed']||!formatDigest.test(out['--reviewed-plan-digest']||'')||!formatDigest.test(out['--reviewed-state-digest']||'')||!out['--backup-dir']))fail('Apply requires both reviewed digests, private backup directory and exclusive-writer confirmation');return out;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
    let client;
    try{
        const a=parseArgs(process.argv.slice(2));let bytes;try{bytes=readFileSync(a['--manifest']);}catch{fail('Cannot read pinned source manifest');}
        const plan=planMccHistoricalRankStorage(bytes);
        if(!a['--apply']&&!a['--check-db'])console.log(JSON.stringify(summarizeMccHistoricalRankStorage(plan),null,2));
        else{
            const uri=process.env.MONGODB_URI;if(!uri||process.env.NODE_TLS_REJECT_UNAUTHORIZED==='0'||/(tlsAllowInvalidCertificates|tlsAllowInvalidHostnames|tlsInsecure)=true|(?:sslValidate|tls|ssl)=false/i.test(uri))fail('Verified secure MONGODB_URI required');
            // Never use a URI argument, print URI or disable TLS verification.
            const {MongoClient}=await import('mongodb');client=new MongoClient(uri,{serverSelectionTimeoutMS:15_000,connectTimeoutMS:10_000,readPreference:'primary',tls:true,tlsAllowInvalidCertificates:false,tlsAllowInvalidHostnames:false});
            await client.connect();
            if(a['--check-db']){const r=await preflightMccHistoricalImport(client,a['--database'],bytes);console.log(JSON.stringify({mode:r.state.mode,planDigest:r.plan.planDigest,stateDigest:r.stateDigest,sourceObservationCount:r.plan.observations.length},null,2));}
            else console.log(JSON.stringify(await applyMccHistoricalImport(client,a['--database'],bytes,{reviewedPlanDigest:a['--reviewed-plan-digest'],reviewedStateDigest:a['--reviewed-state-digest'],backupDir:a['--backup-dir'],exclusiveWriterConfirmed:a['--exclusive-writer-confirmed']===true}),null,2));
        }
    } catch(error){
        // Never surface driver, filesystem or parsed secret content. Internal controlled errors use plain Error.
        console.error(error instanceof ReviewedImportError ? error.message : 'Source import failed; inspect through approved private diagnostic workflow');
        if(error instanceof ReviewedImportError&&error.diagnostics)console.error(JSON.stringify(error.diagnostics));process.exitCode=1;
    } finally {try{await client?.close();}catch{console.error('Database connection could not be cleanly closed');process.exitCode=1;}}
}
