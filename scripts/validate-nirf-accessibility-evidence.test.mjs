import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNirfAccessibilityInputs,validateNirfAccessibility} from './validate-nirf-accessibility-evidence.mjs';
const {data,strength}=loadNirfAccessibilityInputs();
test('57 exact self-reported 2025 accessibility disclosures and 55 faculty form counts, no fabricated facilities',()=>{
 assert.deepEqual(validateNirfAccessibility(data,strength),{institutions:57,responses:171,facultyEnteredCounts:55});
 assert.equal(data.institutions.find(r=>r.sourceId==='IR-O-U-0234').facultyMembersEntered,2938);
 assert(data.institutions.every(r=>!Object.hasOwn(r,'hostelAvailable')&&!Object.hasOwn(r,'facilities')));
});
test('rejects altered sources, answers, counts, invented guarantees and duplicate identities',()=>{
 for(const f of [
 d=>d.institutions[0].sourceUrl='https://example.org',
 d=>d.institutions[0].liftsRampsResponse='All buildings accessible',
 d=>d.institutions[0].facultyMembersEntered=-1,
 d=>d.institutions[1]=structuredClone(d.institutions[0]),
 d=>d.institutions[0].hostelAvailable=true,
 ]){const x=structuredClone(data);f(x);assert.throws(()=>validateNirfAccessibility(x,strength));}
});
