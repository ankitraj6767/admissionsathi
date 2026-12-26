import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { BSON, ObjectId } from 'mongodb';
import { validateCollegeCohort, planCollegeCohort, collegeCohortDigest, backupCollegeSnapshot } from './import-verified-colleges.mjs';

const read = file => JSON.parse(readFileSync(new URL('../data/verified/' + file, import.meta.url), 'utf8'));
const source = read('nirf-2025-cohort-3.json');
const fixture = { ...source, institutions: [source.institutions[0]] };
const docs = () => {
    const row = fixture.institutions[0];
    const state = { _id:new ObjectId(), name:row.state, slug:'fixture-state',status:'active' };
    const city = { _id:new ObjectId(), name:row.city, slug:'fixture-city',state:state._id,status:'active' };
    const category = { _id:new ObjectId(), slug:row.categorySlug,name:row.category,status:'active' };
    return { states:[state], cities:[city], coursecategories:[category], colleges:[], rankings:[] };
};

test('all reviewed college cohorts validate offline and have distinct source identities', () => {
    const all = ['nirf-2025-cohort.json','nirf-2025-cohort-2.json','nirf-2025-cohort-3.json','nirf-2025-cohort-4.json','nirf-2025-cohort-5.json'].flatMap(file=>validateCollegeCohort(read(file)).institutions);
    assert.equal(all.length,184);
    assert.equal(new Set(all.map(row=>row.sourceId)).size,184);
    assert.equal(new Set(all.map(row=>row.sourceId.replace(/^IR-[A-Z]+-/,'') )).size,184);
    assert.equal(new Set(all.map(row=>row.name.toLowerCase().trim()+'|'+row.city.toLowerCase().trim())).size,184);
});

test('duplicate or mismapped institutional evidence and unsafe URLs are rejected', () => {
    const wrong=structuredClone(fixture);
    wrong.institutions[0].categorySlug='medical';
    assert.throws(()=>validateCollegeCohort(wrong),/Category mapping/);
    const duplicate={...fixture,institutions:[fixture.institutions[0],{...fixture.institutions[0],sourceId:'IR-E-U-9999'}]};
    assert.throws(()=>validateCollegeCohort(duplicate),/Duplicate institution and city identity/);
    const unsafe=structuredClone(fixture);
    unsafe.institutions[0].website='https://user:secret@example.invalid/';
    assert.throws(()=>validateCollegeCohort(unsafe));
});

test('preview is reproducible, no inferred metrics, and existing identity stays untouched', () => {
    const snapshot=docs();
    const a=planCollegeCohort(fixture,snapshot),b=planCollegeCohort(fixture,snapshot);
    assert.deepEqual(a,b);
    assert.equal(a.planned.colleges.length,1);
    assert.deepEqual(a.planned.colleges[0].feeRange,{currency:'INR'});
    assert.equal(a.planned.colleges[0].isVerified,false);
    assert.equal(a.planned.rankings[0].categoryName,fixture.institutions[0].category);
    snapshot.colleges.push({...a.planned.colleges[0],name:'Editor adjusted name',slug:'editor-adjusted-slug'});
    const rerun=planCollegeCohort(fixture,snapshot);
    assert.equal(rerun.planned.colleges.length,0);
    assert.equal(rerun.skipped.length,1);
});

test('digest detects reviewed source and identity changes, not unrelated counters', () => {
    const snapshot=docs(), plan=planCollegeCohort(fixture,snapshot);
    const digest=collegeCohortDigest(fixture,snapshot,plan,'reviewed');
    snapshot.states[0].collegeCount=1234;
    assert.equal(collegeCohortDigest(fixture,snapshot,plan,'reviewed'),digest);
    snapshot.states[0].status='inactive';
    assert.notEqual(collegeCohortDigest(fixture,snapshot,plan,'reviewed'),digest);
    assert.notEqual(collegeCohortDigest(fixture,snapshot,plan,'different'),digest);
});

test('backup verifies native ObjectIds, stores digest and refuses overwrite', () => {
    const snapshot=docs(),folder=mkdtempSync(join(tmpdir(),'college-import-preview-'));
    const manifest=backupCollegeSnapshot(folder,'reviewed',snapshot,'a'.repeat(64));
    assert.equal(manifest.length,5);
    const readback=BSON.EJSON.parse(readFileSync(join(folder,'states.ejson'),'utf8'),{relaxed:false});
    assert.equal(String(readback[0]._id),String(snapshot.states[0]._id));
    assert.throws(()=>backupCollegeSnapshot(folder,'reviewed',snapshot,'a'.repeat(64)),/EEXIST/);
});

const delhiLaw=read('nirf-2025-cohort-2.json').institutions.find(r=>r.sourceId==='IR-L-U-0111');
const cuttackSource=read('nirf-2025-cohort-4.json');
const cuttackLaw=cuttackSource.institutions.find(r=>r.sourceId==='IR-L-U-0358');
const cuttackFixture={...cuttackSource,institutions:[cuttackLaw]};
function reviewedDelhiSnapshot(){
    const states=[delhiLaw,cuttackLaw].map(r=>({_id:new ObjectId(),name:r.state,slug:r.state.toLowerCase(),status:'active'}));
    const cities=[delhiLaw,cuttackLaw].map((r,i)=>({_id:new ObjectId(),name:r.city,slug:r.city.toLowerCase().replaceAll(' ','-'),state:states[i]._id,status:'active'}));
    const snapshot={states,cities,coursecategories:[{_id:new ObjectId(),slug:'law',name:'Law',status:'active'}],colleges:[],rankings:[]};
    const delhi=planCollegeCohort({...cuttackSource,institutions:[delhiLaw]},snapshot);
    snapshot.colleges.push(...delhi.planned.colleges);
    snapshot.rankings.push(...delhi.planned.rankings);
    return snapshot;
}

test('reviewed NLU Delhi and NLU Odisha same printed name remain distinct source-linked campuses',()=>{
    const snapshot=reviewedDelhiSnapshot(),before=BSON.EJSON.stringify(snapshot,{relaxed:false});
    const plan=planCollegeCohort(cuttackFixture,snapshot);
    assert.equal(plan.planned.colleges.length,1);
    assert.equal(plan.planned.rankings.length,1);
    assert.equal(plan.planned.colleges[0].slug,'national-law-university-cuttack');
    assert.match(plan.planned.colleges[0].dataSourceNote,/IR-L-U-0358/);
    assert.equal(plan.planned.rankings[0].rank,15);
    assert.equal(snapshot.rankings[0].rank,2);
    assert.notEqual(String(plan.planned.rankings[0].college),String(snapshot.rankings[0].college));
    assert.equal(BSON.EJSON.stringify(snapshot,{relaxed:false}),before);
});

test('NLU name exception fails closed if linked campus evidence, status or ranking is edited',()=>{
    for(const mutate of [
        s=>{s.rankings[0].college=new ObjectId();},
        s=>{s.rankings[0].college=undefined;},
        s=>{s.rankings[0].sourceUrl='https://example.test/'},
        s=>{s.rankings[0].status='archived'},
        s=>{s.colleges[0].dataSourceNote='Edited unverified note'},
        s=>{s.colleges[0].contact.website='https://example.test/'},
        s=>{s.colleges[0].cityName='Different campus'},
        s=>{s.colleges[0].stateName='Different state'},
        s=>{s.colleges[0].status='archived'},
        s=>{s.colleges[0].isDeleted=true},
    ]){
        const snapshot=reviewedDelhiSnapshot();mutate(snapshot);
        assert.throws(()=>planCollegeCohort(cuttackFixture,snapshot),/Existing ranking needs identity reconciliation/);
    }
    const snapshot=reviewedDelhiSnapshot();
    const unrelated={...cuttackLaw,sourceId:'IR-L-U-9999'};
    assert.throws(()=>planCollegeCohort({...cuttackFixture,institutions:[unrelated]},snapshot),/Existing ranking needs identity reconciliation/);
});

test('same category/year/rank slot owned by a different profile also fails before writes',()=>{
    const snapshot=reviewedDelhiSnapshot();
    snapshot.rankings[0].rank=cuttackLaw.rank;
    snapshot.rankings[0].collegeName='Unrelated institution';
    assert.throws(()=>planCollegeCohort(cuttackFixture,snapshot),/Existing ranking slot needs identity reconciliation/);
});

test('review digest includes exact linked existing website used for same-name evidence',()=>{
    const snapshot=reviewedDelhiSnapshot();
    const plan=planCollegeCohort(cuttackFixture,snapshot);
    const a=collegeCohortDigest(cuttackFixture,snapshot,plan,'reviewed');
    snapshot.colleges[0].contact.website='https://example.test/';
    assert.notEqual(collegeCohortDigest(cuttackFixture,snapshot,plan,'reviewed'),a);
});
