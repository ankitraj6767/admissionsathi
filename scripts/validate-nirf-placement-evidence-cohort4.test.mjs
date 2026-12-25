import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPlacementCohort4Inputs,validatePlacementCohort4} from './validate-nirf-placement-evidence-cohort4.mjs';
test('exact reviewed 10 profiles and 20 outcomes',()=>{
 const {data,previous,catalogue}=loadPlacementCohort4Inputs();
 assert.deepEqual(validatePlacementCohort4(data,previous,catalogue),{institutions:10,cohorts:20});
});
test('reject changes including calculated placement and source/year drift',()=>{
 const {data,previous,catalogue}=loadPlacementCohort4Inputs();
 for(const change of [
    d=>{d.institutions[0].cohorts[0].placementSharePercent=100;},
    d=>{d.institutions[0].sourceUrl='https://example.com/fake.pdf';},
    d=>{d.institutions[0].submissionEdition=2026;},
    d=>{d.institutions[0].cohorts[0].medianAnnualSalaryInr=1;},
    d=>{d.institutions[0].cohorts[0].graduationAcademicYear='2024-25';},
    d=>{d.institutions[0].city='Elsewhere';},
 ]){const altered=structuredClone(data);change(altered);assert.throws(()=>validatePlacementCohort4(altered,previous,catalogue));}
});
