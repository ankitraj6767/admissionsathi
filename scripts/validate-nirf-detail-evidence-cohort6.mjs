import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const exactHash={placement:'f2564cb2552f5fa2aa6c3ea1b21a42eb2c37ef9a9f547f7db019a680e809f7f2',strength:'5113c30ce1ad38e4c98c72397cbf5977b4dde2139108f5db00e127cee11586db',access:'3d1200ef61683b4ad0ea8edc9e6e176149ac56dfa9e24a253f09811f18c45fa7'};
const key=r=>[r.institutionName,r.city,r.state,r.officialWebsite].join('|');
const exactKeys=['sourceId','institutionName','city','state','sourceCategory','submissionEdition','sourceUrl','officialWebsite','rankingSource'];
const same=(a,b)=>exactKeys.every(k=>a[k]===b[k]);
const pathCategory=c=>({'Architecture and Planning':'Architecture','Agriculture and Allied Sectors':'Agriculture'})[c]??c;
const count=n=>Number.isSafeInteger(n)&&n>=0;
const denom='graduates in minimum stipulated time (same NIRF programme group and graduating academic year)';
const buildingResponses=['Yes, more than 80% of the buildings','Yes, more than 60% of the buildings','Yes, less than 40% of the buildings','Not available'];
export function loadCohort6Inputs(){
    return {
        placement:read('nirf-2025-placement-evidence-cohort6.json'),
        strength:read('nirf-2025-student-strength-evidence-2.json'),
        access:read('nirf-2025-accessibility-evidence-2.json'),
        previous:['nirf-2025-placement-evidence.json',...[2,3,4,5].map(n=>'nirf-2025-placement-evidence-cohort'+n+'.json')].flatMap(f=>read(f).institutions),
        catalogue:['nirf-2025-cohort.json',...[2,3,4,5].map(n=>'nirf-2025-cohort-'+n+'.json')].flatMap(f=>read(f).institutions),
        previousStrength:read('nirf-2025-student-strength-evidence-1.json').institutions,
        previousAccess:read('nirf-2025-accessibility-evidence-1.json').institutions,
    };
}
export function validateNirfDetailCohort6({placement,strength,access,previous,catalogue,previousStrength,previousAccess}){
    for(const [kind,d] of Object.entries({placement,strength,access})){
        assert.equal(d.schemaVersion,1);assert.equal(d.retrievedOn,'2026-12-27');
        assert.equal(createHash('sha256').update(JSON.stringify(d)).digest('hex'),exactHash[kind],'source-reviewed evidence changed: '+kind);
    }
    assert.equal(placement.institutions.length,64);
    const ids=new Set(previous.map(r=>r.sourceId)),identities=new Set(previous.map(key));
    const medians={reported:0,'withheld-source-discrepancy':0,'not-applicable-zero-placed':0};let cohorts=0;
    for(const r of placement.institutions){
        assert(!ids.has(r.sourceId)&&!identities.has(key(r)),'duplicate reviewed institution');
        assert.equal(catalogue.filter(c=>c.sourceId===r.sourceId&&c.name===r.institutionName&&c.city===r.city&&c.state===r.state&&c.website===r.officialWebsite&&c.rankingSource===r.rankingSource&&c.category===r.sourceCategory).length,1);
        assert.equal(r.submissionEdition,2025);
        assert.equal(r.sourceUrl,'https://www.nirfindia.org/nirfpdfcdn/2025/pdf/'+pathCategory(r.sourceCategory)+'/'+r.sourceId+'.pdf#page=1');
        ids.add(r.sourceId);identities.add(key(r));assert(r.cohorts.length>0);const groups=new Set();
        for(const c of r.cohorts){
            assert.equal(c.graduationAcademicYear,'2023-24');
            assert(/^(?:UG|PG|PG-Integrated) [1-6] years?$/.test(c.programmeGroup)&&!groups.has(c.programmeGroup));groups.add(c.programmeGroup);
            assert([c.graduatingInMinimumTime,c.placed,c.selectedForHigherStudies].every(count));
            assert(c.graduatingInMinimumTime>0&&c.placed+c.selectedForHigherStudies<=c.graduatingInMinimumTime);
            assert.equal(c.placementShareDenominator,denom);assert.equal(c.placementSharePercent,Math.round(c.placed/c.graduatingInMinimumTime*10000)/100);
            assert(c.tableLocator.startsWith('Placement & Higher Studies > ')&&c.tableLocator.endsWith('graduating academic year 2023-24'));
            assert(Object.hasOwn(medians,c.medianStatus));
            if(c.medianStatus==='reported')assert(c.placed>0&&count(c.medianAnnualSalaryInr)&&c.medianAnnualSalaryInr>0);
            else {assert.equal(c.medianAnnualSalaryInr,null);if(c.medianStatus==='not-applicable-zero-placed')assert.equal(c.placed,0);else assert(c.notes.includes('withheld'));}
            medians[c.medianStatus]++;cohorts++;
        }
    }
    assert.equal(cohorts,121);assert.deepEqual(medians,{reported:113,'withheld-source-discrepancy':7,'not-applicable-zero-placed':1});
    assert.equal(strength.institutions.length,60);assert.equal(strength.submissionEdition,2025);
    const stIds=new Set(previousStrength.map(r=>r.sourceId)),stKeys=new Set(previousStrength.map(key));let strengthGroups=0;
    for(const r of strength.institutions){
        assert(!stIds.has(r.sourceId)&&!stKeys.has(key(r)));stIds.add(r.sourceId);stKeys.add(key(r));
        assert.equal(placement.institutions.filter(x=>same(x,r)).length,1);
        assert(['all programmes of all years','programme groups as printed'].includes(r.strengthScope));
        const groups=new Set();assert(r.groups.length>0);
        for(const g of r.groups){
            assert(/^(?:(?:UG|PG) \[\d+ Years? Program\(s\)\]|PG-Integrated(?: \[\d+ Years? Program\(s\)\])?)$/.test(g.programmeGroup)&&!groups.has(g.programmeGroup));groups.add(g.programmeGroup);
            const v=[g.totalStudents,g.fullTuitionReimbursementGovernment,g.fullTuitionReimbursementInstitution,g.fullTuitionReimbursementPrivateBodies];
            assert(v.every(count)&&v[0]>0&&v.slice(1).reduce((a,b)=>a+b,0)<=v[0]);assert.equal(g.tableLocator,'Total Actual Student Strength > '+g.programmeGroup);strengthGroups++;
        }
    }
    assert.equal(strengthGroups,134);
    assert.equal(access.institutions.length,50);assert.equal(access.submissionEdition,2025);
    const acIds=new Set(previousAccess.map(r=>r.sourceId)),acKeys=new Set(previousAccess.map(key));let faculty=0;
    for(const r of access.institutions){
        assert(!acIds.has(r.sourceId)&&!acKeys.has(key(r)));acIds.add(r.sourceId);acKeys.add(key(r));
        assert.equal(strength.institutions.filter(x=>same(x,r)).length,1);
        assert(buildingResponses.includes(r.liftsRampsResponse)&&buildingResponses.includes(r.accessibleToiletsResponse));
        assert(['Yes','No'].includes(r.walkingAidsAndTransportResponse));
        assert.equal(r.tableLocator,'PCS Facilities (three printed questions); Faculty Details (number of faculty members entered where explicitly shown)');
        if(r.facultyMembersEntered!==null){assert(count(r.facultyMembersEntered));faculty++;}
    }
    assert.equal(faculty,50);
    return {placementInstitutions:64,cohorts,medians,strengthInstitutions:60,strengthGroups,accessInstitutions:50,accessResponses:150,faculty};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(JSON.stringify(validateNirfDetailCohort6(loadCohort6Inputs())));
