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
