import {test} from 'node:test';
import assert from 'node:assert/strict';
import {loadInstitutionSeatInputs,validateInstitutionSeatEvidence} from './validate-institution-seat-evidence.mjs';
test('validates disjoint dated intake and original counselling rows',()=>{
 const r=validateInstitutionSeatEvidence(loadInstitutionSeatInputs());
 assert.deepEqual(r,{exactIdentityCandidates:32,nmc2026ApprovedIntakeRecords:4,nmc2025HistoricalRecords:23,mccInstitutions:31,mccInstituteCodes:32,mccQuotaGroups:39,mccCategoryRows:249});
});
test('rejects collisions, source drift, fabricated counts, campus substitution and relabelled historical cycle',()=>{
 const base=loadInstitutionSeatInputs();
 for(const change of [
  d=>d.data.institutions[1]=d.data.institutions[0],
  d=>d.data.institutions.find(r=>r.nmcIntake.length).nmcIntake[0].totalApprovedSeats++,
  d=>d.data.institutions.find(r=>r.mccRound1Quotas.length).mccRound1Quotas[0].rows[0].seats++,
  d=>d.data.institutions.find(r=>r.identity.sourceId==='IR-D-U-0368').mccRound1Quotas[0].instituteCode='200522',
  d=>d.data.sources.nmc2025.academicYear='2026-27',
  d=>d.catalogue.splice(d.catalogue.findIndex(r=>r.sourceId===d.data.institutions[0].identity.sourceId),1),
 ]){const d=structuredClone(base);change(d);assert.throws(()=>validateInstitutionSeatEvidence(d));}
});
