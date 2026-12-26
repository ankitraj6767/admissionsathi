import test from 'node:test';
import assert from 'node:assert/strict';
import {loadNirfStudentStrengthInputs,validateNirfStudentStrength} from './validate-nirf-student-strength-evidence.mjs';
const {data,placement5}=loadNirfStudentStrengthInputs();
test('57 exact source identities, 143 programme-group strength and full reimbursement records, no inferred academic year',()=>{
  assert.deepEqual(validateNirfStudentStrength(data,placement5),{institutions:57,groups:143});
  const r=data.institutions.find(x=>x.sourceId==='IR-E-U-0560').groups.find(x=>x.programmeGroup==='UG [4 Years Program(s)]');
  assert.deepEqual([r.totalStudents,r.fullTuitionReimbursementGovernment,r.fullTuitionReimbursementInstitution,r.fullTuitionReimbursementPrivateBodies],[4462,126,1992,1]);
  assert(!Object.hasOwn(r,'academicYear'));assert(!Object.hasOwn(r,'eligibility'));assert(!Object.hasOwn(r,'percentage'));
});
test('rejects unrelated source, invalid count, repeated group, or any changed reviewed source value',()=>{
  for(const mutate of [d=>d.institutions[0].city='Wrong city',d=>d.institutions[0].sourceUrl='https://example.org/',d=>d.institutions[0].groups[0].fullTuitionReimbursementGovernment=d.institutions[0].groups[0].totalStudents+1,d=>d.institutions[0].groups.push(structuredClone(d.institutions[0].groups[0])),d=>d.institutions[0].groups[0].totalStudents++]){
    const x=structuredClone(data);mutate(x);assert.throws(()=>validateNirfStudentStrength(x,placement5));
  }
});
