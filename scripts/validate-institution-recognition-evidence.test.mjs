import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadInstitutionRecognitionInputs,validateInstitutionRecognitionEvidence} from './validate-institution-recognition-evidence.mjs';
test('validates 99 exact institution candidates and source-separated records',()=>{
 const r=validateInstitutionRecognitionEvidence(loadInstitutionRecognitionInputs());
 assert.deepEqual(r,{exactIdentityCandidates:99,naacRecords:61,parliamentAnnexureRecords:59,certificateRecords:2,ugcListingRecords:80,overlap:42});
});
test('rejects identity collisions, source record mutation and fabricated validity end',()=>{
 const base=loadInstitutionRecognitionInputs();
 for(const change of [
  d=>d.data.institutions[1]=d.data.institutions[0],
  d=>d.data.institutions.find(r=>r.naac?.kind==='parliament-list').naac.validUntil='2030-01-01',
  d=>d.data.institutions.find(r=>r.ugc).ugc.status='Approved for all programmes',
  d=>d.data.institutions.find(r=>r.naac).naac.grade='A++ invented',
  d=>d.catalogue.splice(d.catalogue.findIndex(r=>r.sourceId===d.data.institutions[0].identity.sourceId),1),
  d=>d.sourceRows.splice(d.sourceRows.findIndex(r=>r[0]===d.data.institutions.find(r=>r.ugc).ugc.registryId),1),
 ]){const input=structuredClone(base);change(input);assert.throws(()=>validateInstitutionRecognitionEvidence(input));}
});
