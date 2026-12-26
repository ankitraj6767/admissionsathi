import {describe,expect,it} from 'vitest';
import newRows from '../../../data/verified/nirf-2025-placement-evidence-cohort5.json';
import previousRows from '../../../data/verified/nirf-2025-placement-evidence.json';
import {formatNirfMedian,getNirfPlacementFallback,placementEvidenceReviewedDate} from '@/lib/nirf-placement-evidence';

const fixture=(r:typeof newRows.institutions[number])=>({
    name:r.institutionName,cityName:r.city,stateName:r.state,status:'published',isDeleted:false,
    contact:{website:r.officialWebsite},
    dataSourceNote:'Identity reviewed ('+r.sourceId+'): '+r.rankingSource+'. Other profile metrics not verified.',
});
describe('NIRF placement cohort 5',()=>{
    it('matches every exact profile identity and source note, keeps prior reviewed date',()=>{
        for(const r of newRows.institutions){const result=getNirfPlacementFallback(fixture(r));expect(result?.sourceId).toBe(r.sourceId);expect(result?.cohorts).toEqual(r.cohorts);expect(placementEvidenceReviewedDate(result!)).toBe('2026-12-27');}
        expect(placementEvidenceReviewedDate(previousRows.institutions[0])).toBe('2026-12-26');
    });
    it('rejects ambiguous identity, wrong campus, source collision, deleted status, demo marker and existing placement content',()=>{
        const r=newRows.institutions[0],base=fixture(r);
        for(const candidate of [
            {...base,name:base.name+' alias'},
            {...base,cityName:'Wrong campus'},
            {...base,stateName:'Other state'},
            {...base,contact:{website:'https://example.org/'}},
            {...base,dataSourceNote:base.dataSourceNote.replace(r.sourceId,'IR-E-U-0000')},
            {...base,dataSourceNote:base.dataSourceNote.replace(r.rankingSource,r.rankingSource+'/suffix')},
            {...base,dataSourceNote:'Demo data. '+base.dataSourceNote},
            {...base,status:'draft'},
            {...base,isDeleted:true},
            {...base,placement:{medianPackage:0}},
        ])expect(getNirfPlacementFallback(candidate)).toBeNull();
    });
    it('withholds five discrepant source medians rather than generating annual salary',()=>{
        const withheld=newRows.institutions.flatMap(r=>r.cohorts.filter(c=>c.medianStatus==='withheld-source-discrepancy'));
        expect(withheld).toHaveLength(5);
        for(const c of withheld){expect(c.medianAnnualSalaryInr).toBeNull();expect(formatNirfMedian(c)).toBe('Withheld: source discrepancy');}
    });
});
