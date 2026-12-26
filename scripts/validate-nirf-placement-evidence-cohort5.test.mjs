import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPlacementCohort5Inputs,validatePlacementCohort5} from './validate-nirf-placement-evidence-cohort5.mjs';
const {data,previous,catalogue}=loadPlacementCohort5Inputs();
test('57 official exact identity disclosures, 131 same-row 2023-24 outcomes; 126 medians and five withheld',()=>{
    assert.deepEqual(validatePlacementCohort5(data,previous,catalogue),{institutions:57,cohorts:131,reportedAnnualMedians:126,withheldMedians:5});
    const roorkee=data.institutions.find(x=>x.sourceId==='IR-E-U-0560').cohorts.find(x=>x.programmeGroup==='UG 4 years');
    assert.deepEqual([roorkee.graduatingInMinimumTime,roorkee.placed,roorkee.selectedForHigherStudies,roorkee.medianAnnualSalaryInr],[1102,769,333,1700000]);
    const panjab=data.institutions.find(x=>x.sourceId==='IR-P-U-0078').cohorts.find(x=>x.programmeGroup==='UG 4 years');
    assert.equal(panjab.medianAnnualSalaryInr,null);assert.match(panjab.notes,/180000.*108000/);
});
test('rejects changed identity, year, arithmetic, fabricated salary, duplicate identity and altered exact snapshot',()=>{
    for(const mutation of [
        d=>d.institutions[0].city='Other campus',
        d=>d.institutions[0].rankingSource='https://example.org/',
        d=>d.institutions[0].cohorts[0].graduationAcademicYear='2024-25',
        d=>d.institutions[0].cohorts[0].placed=d.institutions[0].cohorts[0].graduatingInMinimumTime+1,
        d=>d.institutions[0].cohorts[0].medianAnnualSalaryInr=1,
        d=>d.institutions[1]=structuredClone(d.institutions[0]),
        d=>d.institutions[0].cohorts[0].tableLocator+=' fictitious source',
    ]){const x=structuredClone(data);mutation(x);assert.throws(()=>validatePlacementCohort5(x,previous,catalogue));}
});
