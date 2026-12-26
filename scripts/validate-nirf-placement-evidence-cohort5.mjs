import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const reviewedHash='d892ba56e285ae630bcb608e387e33c71c8477f4da0739eefe091fa3f18ec541';
export function loadPlacementCohort5Inputs(){
    const data=read('nirf-2025-placement-evidence-cohort5.json');
    const previous=['nirf-2025-placement-evidence.json','nirf-2025-placement-evidence-cohort2.json','nirf-2025-placement-evidence-cohort3.json','nirf-2025-placement-evidence-cohort4.json'].flatMap(f=>read(f).institutions);
    const catalogue=['nirf-2025-cohort.json','nirf-2025-cohort-2.json','nirf-2025-cohort-3.json','nirf-2025-cohort-4.json','nirf-2025-cohort-5.json'].flatMap(f=>read(f).institutions);
    return {data,previous,catalogue};
}
const key=i=>[i.institutionName,i.city,i.state,i.officialWebsite].join('|');
const pathCategory=category=>({'Architecture and Planning':'Architecture','Agriculture and Allied Sectors':'Agriculture'})[category]??category;
const DENOMINATOR='graduates in minimum stipulated time (same NIRF programme group and graduating academic year)';
export function validatePlacementCohort5(data,previous,catalogue){
    assert.equal(data.schemaVersion,1);
    assert.equal(data.retrievedOn,'2026-12-27');
    assert.equal(data.institutions.length,57);
    const ids=new Set(previous.map(i=>i.sourceId)),identities=new Set(previous.map(key));
    let cohorts=0,reported=0,withheld=0;
    for(const r of data.institutions){
        assert(!ids.has(r.sourceId)&&!identities.has(key(r)),'duplicate reviewed identity');
        const exact=catalogue.filter(i=>i.sourceId===r.sourceId&&i.name===r.institutionName&&i.city===r.city&&i.state===r.state&&i.website===r.officialWebsite&&i.rankingSource===r.rankingSource&&i.category===r.sourceCategory);
        assert.equal(exact.length,1,'unreviewed exact catalogue identity');
        ids.add(r.sourceId);identities.add(key(r));
        assert.equal(r.submissionEdition,2025);
        assert.equal(r.sourceUrl,'https://www.nirfindia.org/nirfpdfcdn/2025/pdf/'+pathCategory(r.sourceCategory)+'/'+r.sourceId+'.pdf#page=1');
        assert(r.cohorts.length>0);
        const groups=new Set();
        for(const c of r.cohorts){
            assert.equal(c.graduationAcademicYear,'2023-24');
            assert(/^(?:UG|PG|PG-Integrated) [1-6] years?$/.test(c.programmeGroup));
            assert(!groups.has(c.programmeGroup),'duplicate group');groups.add(c.programmeGroup);
            assert([c.graduatingInMinimumTime,c.placed,c.selectedForHigherStudies].every(n=>Number.isSafeInteger(n)&&n>=0));
            assert(c.graduatingInMinimumTime>0&&c.placed+c.selectedForHigherStudies<=c.graduatingInMinimumTime);
            assert.equal(c.placementShareDenominator,DENOMINATOR);
            assert.equal(c.placementSharePercent,Math.round(c.placed/c.graduatingInMinimumTime*10000)/100);
            assert(c.tableLocator.startsWith('Placement & Higher Studies > ')&&c.tableLocator.endsWith('graduating academic year 2023-24'));
            if(c.medianStatus==='reported'){assert(c.placed>0&&Number.isSafeInteger(c.medianAnnualSalaryInr)&&c.medianAnnualSalaryInr>0);reported++;}
            else {assert.equal(c.medianStatus,'withheld-source-discrepancy');assert.equal(c.medianAnnualSalaryInr,null);assert(typeof c.notes==='string'&&c.notes.includes('withheld'));withheld++;}
            cohorts++;
        }
    }
    assert.equal(cohorts,131);
    assert.equal(reported,126);
    assert.equal(withheld,5);
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),reviewedHash,'source-reviewed evidence changed');
    return {institutions:data.institutions.length,cohorts,reportedAnnualMedians:reported,withheldMedians:withheld};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
    const {data,previous,catalogue}=loadPlacementCohort5Inputs();
    console.log(JSON.stringify(validatePlacementCohort5(data,previous,catalogue)));
}
