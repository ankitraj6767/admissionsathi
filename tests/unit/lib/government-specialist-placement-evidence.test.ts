import {describe,expect,it} from 'vitest';
import manifest from '../../../data/verified/government-specialist-nirf-placement-evidence-1.json';
import catalogue from '../../../data/verified/official-institution-identities-5.json';
import {validateGovernmentSpecialistPlacementEvidence,getGovernmentSpecialistPlacementFallback} from '@/lib/government-specialist-placement-evidence';
import {getNirfPlacementFallback,formatNirfMedian} from '@/lib/nirf-placement-evidence';
function profile(row=manifest.institutions[0]!){
    const id=catalogue.institutions.find(i=>i.sourceId===row.sourceId)!;
    return {name:id.name,cityName:id.city,stateName:id.state,ownership:id.ownership,status:'published',isDeleted:false,
        contact:{website:id.website},dataSourceNote:'Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('government specialist institution NIRF submitted historical outcomes',()=>{
    it('matches exactly six institutional identities and eleven reviewed graduating cohorts only',()=>{
        const d=validateGovernmentSpecialistPlacementEvidence(manifest);
        expect(d.institutions).toHaveLength(6);expect(d.institutions.flatMap(r=>r.cohorts)).toHaveLength(11);
        for(const r of d.institutions){
            expect(getNirfPlacementFallback(profile(r))).toEqual(r);
            expect(r).not.toHaveProperty('rankingSource');expect(r.sourceScope).toContain('No campus-specific');
            for(const c of r.cohorts){
                expect(c.medianAnnualSalaryInr).toBeNull();
                expect(c.placementSharePercent).toBe(Math.round(c.placed/c.graduatingInMinimumTime*10000)/100);
            }
        }
    });
    it('preserves exact counts, higher study and zero placed, without confusing submission edition with ranking',()=>{
        const d=validateGovernmentSpecialistPlacementEvidence(manifest);
        const pune=d.institutions.find(r=>r.sourceId==='issuer-iiser-pune')!;
        expect(pune.cohorts[0]).toMatchObject({graduationAcademicYear:'2024-25',graduatingInMinimumTime:223,placed:15,selectedForHigherStudies:80});
        expect(pune.cohorts[1]).toMatchObject({graduatingInMinimumTime:17,placed:0,selectedForHigherStudies:7});
        expect(formatNirfMedian(pune.cohorts[0]!)).toContain('period not stated');
        expect(formatNirfMedian(pune.cohorts[1]!)).toContain('zero placed');
        expect(d.institutions.find(r=>r.sourceId==='issuer-iiser-mohali')?.cohorts[0]?.graduationAcademicYear).toBe('2023-24');
    });
    it('rejects non-published, wrong ownership, impostor source note, and admin metrics including zero',()=>{
        const p=profile();
        for(const invalid of [{...p,ownership:'Private'},{...p,status:'draft'},{...p,isDeleted:true},
            {...p,cityName:'Other'},{...p,dataSourceNote:p.dataSourceNote+' extra'},{...p,contact:{website:'https://iiserpune.ac.in.evil.example/'}}]){
            expect(getGovernmentSpecialistPlacementFallback(invalid)).toBeNull();
        }
        for(const placement of [{highestPackage:0},{placementPercentage:0},{medianPackage:0},{averagePackage:0},{summaryHtml:'Editor recorded'},{topRecruiters:['Editor recorded']}]){
            expect(getNirfPlacementFallback({...p,placement})).toBeNull();
        }
    });
    it('rejects unreviewed source, counts, annual salary inference or ranking claims',()=>{
        for(const mutate of [(d:typeof manifest)=>{d.institutions[0]!.cohorts[0]!.placed=999;},
            (d:typeof manifest)=>{Object.assign(d.institutions[0]!.cohorts[0]!,{medianAnnualSalaryInr:1140000});},
            (d:typeof manifest)=>{d.institutions[0]!.sourceUrl='https://example.org/';},
            (d:typeof manifest)=>{Object.assign(d.institutions[0]!,{rank:1});}]){
            const d=structuredClone(manifest);mutate(d);expect(()=>validateGovernmentSpecialistPlacementEvidence(d)).toThrow();
        }
    });
});
