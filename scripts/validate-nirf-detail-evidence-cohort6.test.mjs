import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadCohort6Inputs,validateNirfDetailCohort6} from './validate-nirf-detail-evidence-cohort6.mjs';
test('validates exact cohorts, source URL, provenance, hashes, and consistency',()=>{
  const r=validateNirfDetailCohort6(loadCohort6Inputs());
  assert.equal(r.cohorts,121);assert.equal(r.strengthGroups,134);assert.equal(r.accessResponses,150);
});
test('rejects identity collisions, catalogue drift and source mutation',()=>{
  const inputs=loadCohort6Inputs();
  for(const change of [
      x=>x.previous.push(x.placement.institutions[0]),
      x=>x.catalogue.splice(x.catalogue.findIndex(r=>r.sourceId===x.placement.institutions[0].sourceId),1),
      x=>x.placement.institutions[0].cohorts[0].medianAnnualSalaryInr++,
      x=>x.strength.institutions[0].groups[0].fullTuitionReimbursementGovernment++,
      x=>x.access.institutions[0].walkingAidsAndTransportResponse='No',
  ]){
      const input=structuredClone(inputs);change(input);assert.throws(()=>validateNirfDetailCohort6(input));
  }
});
