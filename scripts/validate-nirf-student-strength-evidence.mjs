import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const exactHash='b9f486302ca86cc3943c476207aeb24bb649fbdcf9496fda1332778b21a3ace4';
export function validateNirfStudentStrength(data,placement5){
  assert.equal(data.schemaVersion,1);assert.equal(data.retrievedOn,'2026-12-27');
  assert.equal(data.submissionEdition,2025);assert.equal(data.institutions.length,57);
  let groups=0;const ids=new Set();
  for(const inst of data.institutions){
    const matches=placement5.institutions.filter(r=>r.sourceId===inst.sourceId&&r.institutionName===inst.institutionName&&r.city===inst.city&&r.state===inst.state&&r.officialWebsite===inst.officialWebsite&&r.rankingSource===inst.rankingSource&&r.sourceUrl===inst.sourceUrl&&r.sourceCategory===inst.sourceCategory&&r.submissionEdition===inst.submissionEdition);
    assert.equal(matches.length,1,'missing exact validated institutional source');assert(!ids.has(inst.sourceId));ids.add(inst.sourceId);
    assert(['all programmes of all years','programme groups as printed'].includes(inst.strengthScope));
    const names=new Set();
    for(const g of inst.groups){
      assert(/^(?:(?:UG|PG) \[\d+ Years? Program\(s\)\]|PG-Integrated(?: \[\d+ Years? Program\(s\)\])?)$/.test(g.programmeGroup));assert(!names.has(g.programmeGroup));names.add(g.programmeGroup);
      const counts=[g.totalStudents,g.fullTuitionReimbursementGovernment,g.fullTuitionReimbursementInstitution,g.fullTuitionReimbursementPrivateBodies];
      assert(counts.every(n=>Number.isSafeInteger(n)&&n>=0)&&g.totalStudents>0);assert(counts.slice(1).reduce((a,n)=>a+n,0)<=g.totalStudents);
      assert.equal(g.tableLocator,'Total Actual Student Strength > '+g.programmeGroup);
      groups++;
    }
    assert(inst.groups.length>0);
  }
  assert.equal(groups,143);assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),exactHash,'source-reviewed evidence changed');
  return {institutions:data.institutions.length,groups};
}
export function loadNirfStudentStrengthInputs(){return {data:read('nirf-2025-student-strength-evidence-1.json'),placement5:read('nirf-2025-placement-evidence-cohort5.json')};}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const {data,placement5}=loadNirfStudentStrengthInputs();console.log(JSON.stringify(validateNirfStudentStrength(data,placement5)));
}
