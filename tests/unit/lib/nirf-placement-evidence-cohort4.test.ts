import { describe,expect,it } from 'vitest';
import manifest from '../../../data/verified/nirf-2025-placement-evidence-cohort4.json';
import { formatNirfMedian,formatNirfPlacementShare,getNirfPlacementFallback,type NirfPlacementEvidence } from '@/lib/nirf-placement-evidence';
function profile(row:NirfPlacementEvidence){
 return {name:row.institutionName,cityName:row.city,stateName:row.state,status:'published',isDeleted:false,contact:{website:row.officialWebsite},
     dataSourceNote:'NIRF ('+row.sourceId+'): '+row.rankingSource+'. Source reviewed.',placement:{topRecruiters:[]}};
}
describe('fourth NIRF placement source cohort',()=>{
    it('matches ten exact source identities and twenty programme groups, no ranks inferred',()=>{
        expect(manifest.institutions).toHaveLength(10);
        expect(manifest.institutions.flatMap(i=>i.cohorts)).toHaveLength(20);
        for(const row of manifest.institutions){
            expect(getNirfPlacementFallback(profile(row))).toEqual(row);
            expect(row.submissionEdition).toBe(2025);
            expect(row).not.toHaveProperty('rank');
        }
    });
    it('rejects fake, conflicting or unpublished identities and preserves admin values',()=>{
        const p=profile(manifest.institutions[0]!);
        for(const bad of [{...p,cityName:'Wrong'},{...p,status:'draft'},{...p,isDeleted:true},{...p,dataSourceNote:'Demo data '+p.dataSourceNote},
            {...p,dataSourceNote:'Unreviewed'},{...p,contact:{website:'https://wrong.example/'}},{...p,placement:{medianPackage:0}},
            {...p,placement:{summaryHtml:'admin placement evidence'}}])expect(getNirfPlacementFallback(bad)).toBeNull();
    });
    it('withholds source discrepancy and unspecified salary periods while preserving counts',()=>{
        const lsr=manifest.institutions.find(r=>r.sourceId==='IR-C-C-6415')!;
        expect(formatNirfMedian(lsr.cohorts[0]!)).toBe('Withheld: source discrepancy');
        expect(formatNirfPlacementShare(lsr.cohorts[0]!)).toBe('26.94%');
        const dibru=manifest.institutions.find(r=>r.sourceId==='IR-P-U-0051')!;
        expect(formatNirfMedian(dibru.cohorts[0]!)).toBe('Withheld: salary period not stated');
        expect(formatNirfPlacementShare(dibru.cohorts[0]!)).toBe('45.65%');
    });
});
