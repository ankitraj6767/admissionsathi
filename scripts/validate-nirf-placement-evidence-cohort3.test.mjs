import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPlacementCohort3Inputs,validatePlacementCohort3} from './validate-nirf-placement-evidence-cohort3.mjs';
import {renderPlacementEvidenceHtml,exactPlacementIdentity} from './validate-nirf-placement-evidence.mjs';
const {cohort3,previous,catalog}=loadPlacementCohort3Inputs();
test('14 additional exact source-linked identities, 35 same-year outcome groups',()=>{
  assert.deepEqual(validatePlacementCohort3(cohort3,previous,catalog),{institutions:14,cohorts:35});
  assert.equal(new Set(cohort3.institutions.map(i=>i.sourceCategory)).size,8);
  assert.equal(cohort3.institutions.flatMap(i=>i.cohorts).filter(c=>c.medianStatus==='withheld-source-discrepancy').length,1);
});
test('rejects changed facts even if internally consistent, unknown counts or misleading claims',()=>{
 for(const mutate of [
   d=>{d.institutions[0].cohorts[0].medianAnnualSalaryInr=800000;},
   d=>{d.institutions[0].cohorts[0].placementSharePercent=100;},
   d=>{d.institutions[0].cohorts[0].graduatingInMinimumTime=0;},
   d=>{d.institutions[0].sourceUrl='https://evil.example.org';},
   d=>{d.institutions[0].city='Other city';},
   d=>{d.institutions[0].cohorts[0].eligibleForPlacement=900;},
   d=>{d.institutions[1]=structuredClone(previous[0]);},
 ]) {const d=structuredClone(cohort3);mutate(d);assert.throws(()=>validatePlacementCohort3(d,previous,catalog));}
});
test('literal source categories, one withheld conflicting salary and small-cohort notes remain readable',()=>{
 const spa=cohort3.institutions.find(i=>i.sourceId==='IR-A-U-0627');
 const disputed=spa.cohorts.find(r=>r.programmeGroup==='UG 5 years');
 assert.equal(disputed.medianAnnualSalaryInr,null);assert.equal(disputed.placed,58);
 assert.match(renderPlacementEvidenceHtml(spa),/Withheld: source discrepancy/);
 assert.match(renderPlacementEvidenceHtml(spa),/Architecture\/IR-A-U-0627.pdf/);
 const aau=cohort3.institutions.find(i=>i.sourceId==='IR-G-U-0048');
 assert.equal(aau.cohorts[0].medianAnnualSalaryInr,72000);
 assert.match(renderPlacementEvidenceHtml(aau),/not a participation-based placement rate/);
 assert.match(renderPlacementEvidenceHtml(aau),/Agriculture\/IR-G-U-0048.pdf/);
 for(const i of cohort3.institutions) {
  const p={name:i.institutionName,cityName:i.city,stateName:i.state,contact:{website:i.officialWebsite},status:'published',isDeleted:false,dataSourceNote:'Source ('+i.sourceId+'): '+i.rankingSource+'.'};
  assert(exactPlacementIdentity(p,i));assert(!exactPlacementIdentity({...p,dataSourceNote:i.rankingSource},i));
 }
});
