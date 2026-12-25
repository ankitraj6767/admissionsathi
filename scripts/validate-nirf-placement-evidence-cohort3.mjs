/** Source-reviewed, read-only third cohort validator. No DB/network imports. */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';
import { validatePlacementEvidence } from './validate-nirf-placement-evidence.mjs';
const read = file => JSON.parse(readFileSync(new URL('../data/verified/'+file,import.meta.url),'utf8'));
const manifestHash = 'a12416af165f8de2726504b1a17e99480ab79909f0a149c99c842d2a24c792fc';
export function loadPlacementCohort3Inputs() {
    const cohort3=read('nirf-2025-placement-evidence-cohort3.json');
    const previous=['nirf-2025-placement-evidence.json','nirf-2025-placement-evidence-cohort2.json'].flatMap(f=>read(f).institutions);
    const catalog={institutions:['nirf-2025-cohort.json','nirf-2025-cohort-2.json','nirf-2025-cohort-3.json','nirf-2025-cohort-4.json','nirf-2025-cohort-5.json'].flatMap(f=>read(f).institutions)};
    return {cohort3,previous,catalog};
}
export function validatePlacementCohort3(data,previous,catalog) {
    const summary=validatePlacementEvidence(data,catalog,{maxInstitutions:15});
    assert.deepEqual(summary,{institutions:14,cohorts:35});
    const key=r=>[r.institutionName,r.city,r.state,r.officialWebsite].join('|');
    const ids=new Set(previous.map(i=>i.sourceId)),identities=new Set(previous.map(key));
    for (const row of data.institutions) {
        assert(!ids.has(row.sourceId)&&!identities.has(key(row)),'duplicate prior evidence identity');
        assert(row.cohorts.every(c=>c.graduationAcademicYear==='2023-24'),'unexpected graduation cohort');
    }
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),manifestHash,'reviewed evidence differs; re-review official disclosure');
    return summary;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href) {
    const {cohort3,previous,catalog}=loadPlacementCohort3Inputs();
    console.log(JSON.stringify(validatePlacementCohort3(cohort3,previous,catalog)));
}
