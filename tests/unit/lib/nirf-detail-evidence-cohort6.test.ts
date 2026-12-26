import {describe,it,expect} from 'vitest';
import placement from '../../../data/verified/nirf-2025-placement-evidence-cohort6.json';
import strength from '../../../data/verified/nirf-2025-student-strength-evidence-2.json';
import accessibility from '../../../data/verified/nirf-2025-accessibility-evidence-2.json';
import {getNirfPlacementFallback,formatNirfMedian,placementEvidenceReviewedDate} from '@/lib/nirf-placement-evidence';
import {getNirfStudentStrengthEvidence} from '@/lib/nirf-student-strength-evidence';
import {getNirfAccessibilityEvidence} from '@/lib/nirf-accessibility-evidence';
const fixture=(r:typeof placement.institutions[number]|typeof strength.institutions[number]|typeof accessibility.institutions[number])=>({
    name:r.institutionName,cityName:r.city,stateName:r.state,status:'published',isDeleted:false,
    contact:{website:r.officialWebsite},dataSourceNote:'Source identity ('+r.sourceId+'): '+r.rankingSource+'.',
});
describe('second NIRF historical institution evidence batch',()=>{
    it('resolves all exact identities with previous fallback retained and review date correct',()=>{
        for(const r of placement.institutions){
            const found=getNirfPlacementFallback(fixture(r));expect(found).toEqual(r);expect(placementEvidenceReviewedDate(found!)).toBe('2026-12-27');
        }
        for(const r of strength.institutions)expect(getNirfStudentStrengthEvidence(fixture(r))).toEqual(r);
        for(const r of accessibility.institutions)expect(getNirfAccessibilityEvidence(fixture(r))).toEqual(r);
    });
    it('rejects missing/exaggerated source markers, draft/deleted/sample profiles and preserves explicit placement data',()=>{
        const r=accessibility.institutions[0],base=fixture(r);
        for(const changed of [
            {...base,name:base.name+' other campus'},{...base,cityName:'Wrong campus'},{...base,stateName:'Wrong state'},
            {...base,status:'draft'},{...base,isDeleted:true},{...base,contact:{website:'https://example.org/'}},
            {...base,dataSourceNote:'Synthetic data. '+base.dataSourceNote},{...base,dataSourceNote:base.dataSourceNote.replace(r.rankingSource,r.rankingSource+'/other')},
        ]){
            expect(getNirfPlacementFallback(changed)).toBeNull();expect(getNirfStudentStrengthEvidence(changed)).toBeNull();expect(getNirfAccessibilityEvidence(changed)).toBeNull();
        }
        expect(getNirfPlacementFallback({...base,placement:{medianPackage:0}})).toBeNull();
    });
    it('preserves the salary discrepancy and zero-placed semantics and actual access limitations',()=>{
        const rows=placement.institutions.flatMap(r=>r.cohorts);
        const withheld=rows.filter(r=>r.medianStatus==='withheld-source-discrepancy');
        expect(withheld).toHaveLength(7);expect(withheld.every(r=>r.medianAnnualSalaryInr===null&&formatNirfMedian(r)==='Withheld: source discrepancy')).toBe(true);
        const zero=rows.filter(r=>r.medianStatus==='not-applicable-zero-placed');expect(zero).toHaveLength(1);expect(formatNirfMedian(zero[0])).toBe('Not applicable (zero placed)');
        const nip=accessibility.institutions.find(r=>r.sourceId==='IR-P-U-0380');
        expect(nip?.accessibleToiletsResponse).toBe('Yes, less than 40% of the buildings');
        const alagappa=accessibility.institutions.find(r=>r.sourceId==='IR-C-C-28526');
        expect(alagappa?.walkingAidsAndTransportResponse).toBe('No');
    });
});
