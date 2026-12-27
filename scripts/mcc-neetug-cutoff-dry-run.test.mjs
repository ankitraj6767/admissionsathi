import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import { buildMccDryRun } from './mcc-neetug-cutoff-dry-run.mjs';
const manifest = readFileSync(process.env.MCC_SOURCE_MANIFEST || new URL('../data/verified/mcc-neetug-2026-round1-ranks.json',import.meta.url));
const defaults = {relationStatus:'active', collegePublished:'published', coursePublished:'published', collegeDeleted:false, courseDeleted:false,
    examPublished:'published',examDeleted:false,examSlug:'neet-ug',examShortName:'NEET UG',exactExamRelation:true,level:'Undergraduate',actualLevel:'Undergraduate'};
const aiims = {...defaults,collegeSlug:'all-india-institute-of-medical-sciences-delhi-new-delhi',collegeSlugActual:'all-india-institute-of-medical-sciences-delhi-new-delhi',
    collegeName:'All India Institute of Medical Sciences, Delhi',collegeIdentity:'All India Institute of Medical Sciences, Delhi',courseName:'Bachelor of Medicine and Bachelor of Surgery (M.B.B.S.)',actualCourse:'MBBS',
    sourceId:'IR-D-N-15',programmeSourceUrl:'https://docs.aiimsexams.ac.in/sites/Prospectus%20of%20MBBS%202025_0001.pdf#page=3',admissionsUrl:'https://mcc.nic.in/ug-medical-counselling/',admissionRoute:'NEET UG; MCC counselling'};
const maids = {...defaults,collegeSlug:'maulana-azad-institute-of-dental-sciences-delhi',collegeSlugActual:'maulana-azad-institute-of-dental-sciences-delhi',collegeName:'Maulana Azad Institute of Dental Sciences',collegeIdentity:'Maulana Azad Institute of Dental Sciences',courseName:'Bachelor of Dental Surgery (BDS)',actualCourse:'Bachelor of Dental Surgery (BDS)',sourceId:'IR-N-C-28507',programmeSourceUrl:'https://maids.delhi.gov.in/maids/bds-course',admissionsUrl:'https://maids.delhi.gov.in/notifications?page=1',admissionRoute:'NEET UG'};

test('pinned source accounts for every row and exact two known cohort candidates only',()=>{
    const r=buildMccDryRun(manifest,[aiims,maids]);
    assert.deepEqual(r.reasons,{source_scope_candidate:2,exact_identity_scope_unsupported:19,ambiguous_constituent:1,no_reviewed_crosswalk:3274,missing_or_stale_relation:0,ambiguous_relation:0});
    assert.deepEqual(r.candidates.map(c=>[c.allottedCategory,c.lastRank,c.lastPage,c.allotmentCount]),[['SC',68348,520,1],['ST',72538,528,1]]);
    assert.equal(r.candidates.every(c=>c.quota==='All India'&&!('annualFee' in c)&&!('seats' in c)&&!('nirfRank' in c)&&!('closingRank' in c)),true);
    assert.equal(r.mode,'DRY_RUN_ONLY_NOT_IMPORTABLE'); assert.match(r.reviewDigest,/^[a-f0-9]{64}$/);
});
test('review hash is independent of snapshot ordering and changes on eligibility drift',()=>{
    const a=buildMccDryRun(manifest,[aiims,maids]);
    assert.equal(a.reviewDigest,buildMccDryRun(manifest,[maids,aiims]).reviewDigest);
    assert.notEqual(a.reviewDigest,buildMccDryRun(manifest,[aiims,{...maids,examDeleted:true}]).reviewDigest);
});
test('missing and stale relation abstain, not fuzzy institution match',()=>{
    for (const r of [{...maids,collegeIdentity:'Maulana Azad Medical College'},{...maids,sourceId:'unexpected'}, {...maids,exactExamRelation:false}, {...maids,coursePublished:'draft'}, {...maids,collegeDeleted:true}, {...maids,examSlug:'neet-pg'}, {...maids,actualLevel:'Postgraduate'}]) {
        const result=buildMccDryRun(manifest,[aiims,r]); assert.equal(result.candidates.length,0); assert.equal(result.reasons.missing_or_stale_relation,11);
    }
    assert.equal(buildMccDryRun(manifest,[]).reasons.missing_or_stale_relation,21);
});
test('duplicate scope abstains even if one candidate is stale',()=>{
    const r=buildMccDryRun(manifest,[aiims,maids,{...maids,sourceId:'duplicate'}]);
    assert.equal(r.reasons.ambiguous_relation,11); assert.equal(r.candidates.length,0);
    const alias=buildMccDryRun(manifest,[aiims,maids,{...maids,collegeSlug:'stale-copy',courseName:'BDS',sourceId:'duplicate'}]);
    assert.equal(alias.reasons.ambiguous_relation,11); assert.equal(alias.candidates.length,0);
});
test('unreviewed source or malformed snapshot rejects before review',()=>{
    assert.throws(()=>buildMccDryRun(Buffer.concat([manifest,Buffer.from(' ')]),[aiims,maids]),/Unreviewed manifest/);
    assert.throws(()=>buildMccDryRun(manifest,[null]),/Malformed/);
});


test('unrelated snapshot data or private identifiers are never echoed',()=>{
    const sentinel='PRIVATE_SENTINEL_NEVER_ECHO';
    const normal=buildMccDryRun(manifest,[aiims,maids]);
    const extra=buildMccDryRun(manifest,[{...aiims,privateRecordId:sentinel},{...maids,secretValue:sentinel}, {collegeSlug:sentinel}]);
    assert.deepEqual(extra,normal); assert.equal(JSON.stringify(extra).includes(sentinel),false);
});
test('CLI malformed JSON or missing snapshot never echoes sensitive path or parser snippet',()=>{
    const dir=mkdtempSync(join(tmpdir(),'mcc-dry-run-review-test-'));
    const sentinel='PRIVATE_SENTINEL_NEVER_ECHO';
    try {
        const source=join(dir,'source.json'), snapshot=join(dir,sentinel+'.json');
        writeFileSync(source,manifest); writeFileSync(snapshot,'{invalid '+sentinel);
        const args=[fileURLToPath(new URL('./mcc-neetug-cutoff-dry-run.mjs',import.meta.url)),'--manifest',source,'--relations'];
        for (const path of [snapshot, join(dir,sentinel,'missing.json')]) {
            const result=spawnSync(process.execPath,[...args,path],{encoding:'utf8'});
            assert.equal(result.status,1); assert.equal(result.stdout,''); assert.equal(result.stderr.includes(sentinel),false);
            assert.match(result.stderr,/Relation snapshot must be valid JSON|Unable to read the relation snapshot/);
        }
    } finally { rmSync(dir,{recursive:true,force:true}); }
});
