import {describe,expect,it} from 'vitest';
import data from '../../../data/verified/nonranked-placement-evidence-2.json';
import {getNonrankedPlacementEvidence} from '@/lib/nonranked-placement-evidence';

const profile=(r:typeof data.rows[number])=>({name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,contact:{website:r.officialWebsite},dataSourceNote:r.sourceNote});
describe('nonranked institution placement outcomes',()=>{
    it('links exact reviewed published identities only; admin metrics take precedence',()=>{
        for(const row of data.rows){
            const p=profile(row);
            expect(getNonrankedPlacementEvidence(p)).toEqual(row);
            expect(getNonrankedPlacementEvidence({...p,status:'draft'})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,isDeleted:true})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,name:p.name+' Other'})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,cityName:'Other'})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,stateName:'Other'})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,ownership:'Private'})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,contact:{website:'https://example.org/'}})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,dataSourceNote:p.dataSourceNote+' demo data'})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,placement:{medianPackage:0}})).toBeNull();
            expect(getNonrankedPlacementEvidence({...p,placement:{summaryHtml:'Published administrator report'}})).toBeNull();
        }
    });
    it('keeps graduation years and source salary scope, without inventing annual salary or zero salary',()=>{
        expect(data.rows).toHaveLength(22);
        const cohorts=data.rows.flatMap(r=>r.cohorts);
        expect(cohorts).toHaveLength(54);
        expect(cohorts.filter(c=>c.medianStatus==='withheld-scope-not-stated')).toHaveLength(2);
        expect(cohorts.filter(c=>c.medianStatus==='not-applicable-zero-placed')).toHaveLength(6);
        for(const row of data.rows)for(const c of row.cohorts){
            expect(c.graduationAcademicYear).toBe(`${row.submissionEdition-2}-${String(row.submissionEdition-1).slice(-2)}`);
            expect(c.placed+c.selectedForHigherStudies).toBeLessThanOrEqual(c.graduatingInMinimumTime);
            if(c.medianStatus!=='reported-period-not-stated')expect(c.medianSourceAmountInr).toBeNull();
            expect(c).not.toHaveProperty('medianAnnualSalaryInr');
        }
    });
});
