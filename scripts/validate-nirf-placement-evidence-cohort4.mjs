import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const reviewedHash='5774ab700c0ba96751d4748ce3f76f3ca599963f881f5fba3e3730d2bf562f14';
export function loadPlacementCohort4Inputs(){
    const data=read('nirf-2025-placement-evidence-cohort4.json');
    const previous=['nirf-2025-placement-evidence.json','nirf-2025-placement-evidence-cohort2.json','nirf-2025-placement-evidence-cohort3.json'].flatMap(f=>read(f).institutions);
    const catalogue=['nirf-2025-cohort.json','nirf-2025-cohort-2.json','nirf-2025-cohort-3.json','nirf-2025-cohort-4.json','nirf-2025-cohort-5.json'].flatMap(f=>read(f).institutions);
    return {data,previous,catalogue};
}
const identityKey=i=>[i.institutionName,i.city,i.state,i.officialWebsite].join('|');
export function validatePlacementCohort4(data,previous,catalogue){
    assert.equal(data.retrievedOn,'2026-12-26');
    assert.equal(data.institutions.length,10);
    const seen=new Set(previous.map(i=>i.sourceId)),existing=new Set(previous.map(identityKey));
    let cohorts=0;
    for(const r of data.institutions){
        assert(!seen.has(r.sourceId)&&!existing.has(identityKey(r)),'duplicate cohort identity');
        const exact=catalogue.filter(i=>i.sourceId===r.sourceId&&i.name===r.institutionName&&i.city===r.city&&i.state===r.state&&i.website===r.officialWebsite&&i.rankingSource===r.rankingSource);
        assert.equal(exact.length,1,'unreviewed source-catalogue identity');
        seen.add(r.sourceId);existing.add(identityKey(r));
        assert.equal(r.submissionEdition,2025);
        const canonical='https://www.nirfindia.org/nirfpdfcdn/2025/pdf/'+r.sourceCategory+'/'+r.sourceId+'.pdf#page=1';
        const exceptions={
            'IR-O-U-0392':'https://curaj.ac.in/public/files/ranking/NIRF-2025%20%28Overall%20Discipline%29.pdf#page=1',
            'IR-P-U-0051':'https://dibru-files.sgp1.cdn.digitaloceanspaces.com/website/fwuD6N3PnUGdcs0x3aSVAmF90gVsjpAaIcCXAB6L.pdf#page=1',
        };
        assert.equal(r.sourceUrl,exceptions[r.sourceId]??canonical,'unapproved source PDF');
        const groups=new Set();
        for(const c of r.cohorts){
            assert.equal(c.graduationAcademicYear,'2023-24');
            assert(!groups.has(c.programmeGroup),'duplicate group');groups.add(c.programmeGroup);
            assert([c.graduatingInMinimumTime,c.placed,c.selectedForHigherStudies].every(n=>Number.isSafeInteger(n)&&n>=0));
            assert(c.placed+c.selectedForHigherStudies<=c.graduatingInMinimumTime&&c.graduatingInMinimumTime>0);
            assert.equal(c.placementSharePercent,Math.round(c.placed/c.graduatingInMinimumTime*10000)/100);
            assert.equal(c.placementShareDenominator,'graduates in minimum stipulated time (same NIRF programme group and graduating academic year)');
            if(c.medianStatus==='reported')assert(Number.isSafeInteger(c.medianAnnualSalaryInr)&&c.medianAnnualSalaryInr>0&&c.placed>0);
            else{
                assert(['withheld-source-discrepancy','withheld-period-not-stated'].includes(c.medianStatus));
                assert.equal(c.medianAnnualSalaryInr,null);assert(c.notes?.length>0);
            }
            cohorts++;
        }
    }
    assert.equal(cohorts,20);
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),reviewedHash,'source-reviewed evidence changed');
    return {institutions:10,cohorts};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
    const {data,previous,catalogue}=loadPlacementCohort4Inputs();console.log(JSON.stringify(validatePlacementCohort4(data,previous,catalogue)));
}
