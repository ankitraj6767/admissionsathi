import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const read=f=>JSON.parse(readFileSync(new URL('../data/verified/'+f,import.meta.url),'utf8'));
const exactHash='e89c29a4be45c7e54c3e330f3f34b996c03d811f48c64f5180f919b70ff30ed5';
const states=s=>s.toLowerCase().replaceAll('&','and').replaceAll('chattisgarh','chhattisgarh').replaceAll('pondicherry','puducherry').replace(/[^a-z0-9]+/g,'');
const count=n=>Number.isSafeInteger(n)&&n>=0;
export function loadInstitutionSeatInputs(){
    return{
        data:read('institution-seat-evidence-1.json'),
        catalogue:['nirf-2025-cohort.json',...[2,3,4,5].map(n=>'nirf-2025-cohort-'+n+'.json'),...[1,2,3,4,5,6].map(n=>'official-institution-identities-'+n+'.json'),'official-nongovernment-institution-identities-1.json'].flatMap(f=>read(f).institutions),
    };
}
export function validateInstitutionSeatEvidence({data,catalogue}){
    assert.equal(data.schemaVersion,1);assert.equal(data.reviewedOn,'2026-12-27');assert.equal(data.institutions.length,32);
    const {nmc2026,nmc2025,mcc2026}=data.sources;
    assert.equal(nmc2026.sourceUrl,'https://nmc.org.in/final-seat-matrix');assert.equal(nmc2026.kind,'regulator-approved-intake');assert.equal(nmc2026.asOf,'2026-09-18');assert.equal(nmc2026.academicYear,'2026-27');
    assert.equal(nmc2025.sourceUrl,'https://nmc.org.in/whats-new/download/910');assert.equal(nmc2025.kind,'regulator-historical-intake');assert.equal(nmc2025.asOf,'2025-12-03');assert.equal(nmc2025.academicYear,'2025-26');
    assert.equal(mcc2026.sourceUrl,'https://cdnbbsr.s3waas.gov.in/s3e0f7a4d0ef9b84b83b693bbf3feb8e6e/uploads/2026/08/202608071226580477.pdf');assert.equal(mcc2026.sourceIndex,'https://mcc.nic.in/current-events-ug/page/2/');assert.equal(mcc2026.round,'Round 1');assert.equal(mcc2026.kind,'counselling-round-matrix');assert.equal(mcc2026.sourceDate,'2026-08-07');assert.equal(mcc2026.academicYear,'2026-27');
    assert.equal(mcc2026.sourceCategoryRows,3493);assert.equal(mcc2026.sourceInstitutionCodes,606);assert.equal(mcc2026.sourcePrintedTotalSeats,31728);
    const ids=new Set(),identityKeys=new Set(),nmcKeys=new Set(),mccGroupKeys=new Set(),mccCategoryKeys=new Set(),mccOwners=new Map();let current=0,historical=0,mccInstitutions=0,groups=0,categories=0,sourceCellsTotal=0;
    for(const r of data.institutions){
        const id=r.identity;
        const key=JSON.stringify([id.name,id.city,id.state,id.officialWebsite]);assert(!ids.has(id.sourceId)&&!identityKeys.has(key));ids.add(id.sourceId);identityKeys.add(key);
        const found=catalogue.filter(c=>c.sourceId===id.sourceId&&c.name===id.name&&c.city===id.city&&c.state===id.state&&c.website===id.officialWebsite);
        assert.equal(found.length,1);const c=found[0];assert.equal(id.sourceKind,c.rankingSource?'ranked':'issuer');assert.equal(id.identitySourceUrl,c.rankingSource??c.governmentSource);assert.equal(id.locationSourceUrl,c.locationSource??null);
        assert(r.nmcIntake.length<=2&&r.mccRound1Quotas.length<=4&&(r.nmcIntake.length||r.mccRound1Quotas.length));
        const perInstitution=new Set();
        for(const n of r.nmcIntake){
            const nk=n.sourceKey+'|'+n.serial;assert(!nmcKeys.has(nk)&&!perInstitution.has(n.sourceKey));nmcKeys.add(nk);perInstitution.add(n.sourceKey);
            assert.equal(states(n.printedState),states(id.state));assert(n.printedInstitution.length>0&&n.printedInstitution.length<=200);
            assert(count(n.totalApprovedSeats)&&n.totalApprovedSeats>0&&count(n.serial)&&n.serial>0&&count(n.sourcePage));
            if(n.sourceKey==='nmc2026'){
                current++;
                assert(['IR-D-C-45654','IR-N-U-0523','issuer-rims-imphal','issuer-neigrihms-shillong'].includes(id.sourceId),'non-INI current source only');
                assert(/^[A-Z]{2}\/\d{3}\/[GP]\/\d$/.test(n.institutionCode)&&n.sourcePage>=6&&n.sourcePage<=28);
                assert(count(n.renewedSeats)&&count(n.increasedSeats)&&n.renewedSeats+n.increasedSeats===n.totalApprovedSeats);
            }else{
                historical++;assert.equal(n.sourceKey,'nmc2025');assert.equal(n.institutionCode,null);assert.equal(n.renewedSeats,null);assert.equal(n.increasedSeats,null);assert(n.sourcePage>=3&&n.sourcePage<=31);
                assert.notEqual(id.sourceId,'IR-D-U-0368','combined historical JIPMER campuses not attached to one campus');
            }
        }
        if(r.mccRound1Quotas.length)mccInstitutions++;
        for(const g of r.mccRound1Quotas){
            assert.equal(g.sourceKey,'mcc2026');assert(/^\d{6}$/.test(g.instituteCode));assert(g.printedInstitution.endsWith('('+g.instituteCode+')'));
            assert.equal(states(g.printedState),states(id.state));assert(g.printedInstitution.length<=220);
            assert(['MBBS (MBBS)','BDS (BDS)'].includes(g.programmeAsListed));
            assert(g.quotaAsListed.length>0&&g.quotaAsListed.length<=100);
            assert.equal(g.quotaLabelIncomplete,g.quotaAsListed==='Delhi NCR Children/Widows of Personnel of the');
            assert(!mccOwners.has(g.instituteCode)||mccOwners.get(g.instituteCode)===id.sourceId,'MCC institute code assigned to another profile');mccOwners.set(g.instituteCode,id.sourceId);
            assert.notEqual(g.instituteCode,'200522','JIPMER Karaikal excluded');if(id.sourceId==='IR-D-U-0368')assert.equal(g.instituteCode,'200521');
            if(g.instituteCode==='200242')assert.equal(g.institutionRelationSource,'https://mgpgi.py.gov.in/about-us');
            else if(g.instituteCode==='200288')assert.equal(g.institutionRelationSource,'https://www.kgmu.org/department.php?department=Faculty-of-Dental-Sciences&dept_type=1');
            else assert.equal(g.institutionRelationSource,null);
            const groupKey=[g.instituteCode,g.quotaAsListed,g.programmeAsListed].join('|');assert(!mccGroupKeys.has(groupKey));mccGroupKeys.add(groupKey);groups++;
            assert(g.rows.length>=1&&g.rows.length<=20);
            for(const row of g.rows){
                const categoryKey=[groupKey,row.categoryAsListed,row.seatGenderAsListed].join('|');assert(!mccCategoryKeys.has(categoryKey));mccCategoryKeys.add(categoryKey);
                assert(/^(BC|EW|OP|SC|ST) (NO|PH)$/.test(row.categoryAsListed));assert(['Both','Female Only'].includes(row.seatGenderAsListed));
                assert(count(row.seats)&&row.seats>0&&row.seats<=500);
                assert(Number.isSafeInteger(row.sourcePage)&&row.sourcePage>=1&&row.sourcePage<=298&&Number.isSafeInteger(row.sourceTableRow)&&row.sourceTableRow>=1);
                categories++;sourceCellsTotal+=row.seats;
            }
        }
    }
    assert.equal(current,4);assert.equal(historical,23);assert.equal(mccInstitutions,31);assert.equal(mccOwners.size,32);assert.equal(groups,39);assert.equal(categories,249);assert.equal(sourceCellsTotal,2889);
    assert.equal(createHash('sha256').update(JSON.stringify(data)).digest('hex'),exactHash,'source-reviewed evidence changed');
    return{exactIdentityCandidates:32,nmc2026ApprovedIntakeRecords:current,nmc2025HistoricalRecords:historical,mccInstitutions,mccInstituteCodes:mccOwners.size,mccQuotaGroups:groups,mccCategoryRows:categories};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)console.log(JSON.stringify(validateInstitutionSeatEvidence(loadInstitutionSeatInputs())));
