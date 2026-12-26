import {describe,expect,it} from 'vitest';
import manifest from '../../../data/verified/government-agriculture-nirf-placement-evidence-1.json';
import catalogue from '../../../data/verified/official-institution-identities-5.json';
import {validateGovernmentAgriculturePlacementEvidence,getGovernmentAgriculturePlacementFallback} from '@/lib/government-agriculture-placement-evidence';
import {getNirfPlacementFallback,formatNirfMedian} from '@/lib/nirf-placement-evidence';
function profile(row=manifest.institutions[0]!){
    const id=catalogue.institutions.find(i=>i.sourceId===row.sourceId)!;
    return {name:id.name,cityName:id.city,stateName:id.state,ownership:id.ownership,status:'published',isDeleted:false,
        contact:{website:id.website},dataSourceNote:'Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('government agricultural university historical submitted outcomes',()=>{
    it('validates four institution identities and ten same-cohort aggregate outcome rows',()=>{
        const d=validateGovernmentAgriculturePlacementEvidence(manifest);
        expect(d.institutions).toHaveLength(4);expect(d.institutions.flatMap(r=>r.cohorts)).toHaveLength(10);
        for(const r of d.institutions){
            expect(getNirfPlacementFallback(profile(r))).toEqual(r);
            expect(r.sourceScope).toContain('not campus-specific');expect(r).not.toHaveProperty('rank');
            for(const c of r.cohorts){
                expect(c.medianAnnualSalaryInr).toBeNull();
                expect(c.placementSharePercent).toBe(Math.round(c.placed/c.graduatingInMinimumTime*10000)/100);
                expect(formatNirfMedian(c)).toContain('period not stated');
            }
        }
    });
    it('retains both report-category distinctions and historical PG scope without merging different submissions',()=>{
        const d=validateGovernmentAgriculturePlacementEvidence(manifest);
        const rlb=d.institutions.find(r=>r.sourceId.includes('rani-lakshmi'))!;
        expect(rlb.sourceCategory).toBe('Overall');
        expect(rlb.sourceScope).toContain('different outcome counts');
        expect(rlb.cohorts[0]).toMatchObject({graduatingInMinimumTime:71,placed:4,selectedForHigherStudies:39});
        const vnm=d.institutions.find(r=>r.sourceId.includes('vasantrao'))!;
        expect(vnm.sourceCategory).toBe('Agriculture and Allied Sectors');
        expect(vnm.cohorts[0]).toMatchObject({graduatingInMinimumTime:732,placed:382,selectedForHigherStudies:276});
        const pdk=d.institutions.find(r=>r.sourceId.includes('panjabrao'))!;
        expect(pdk.cohorts.map(c=>c.graduationAcademicYear)).toEqual(['2021-22','2020-21']);
    });
    it('fails closed for individual campuses, changed identity and existing editor metric including zero',()=>{
        const p=profile();
        for(const invalid of [{...p,ownership:'Private'},{...p,status:'draft'},{...p,isDeleted:true},
            {...p,name:p.name+' College'},{...p,cityName:'Other'},{...p,dataSourceNote:p.dataSourceNote+' extra'},
            {...p,contact:{website:'https://kvasu.ac.in.evil.example/'}}])expect(getGovernmentAgriculturePlacementFallback(invalid)).toBeNull();
        for(const placement of [{highestPackage:0},{placementPercentage:0},{medianPackage:0},{averagePackage:0},{summaryHtml:'Editor recorded'},{topRecruiters:['Editor recorded']}])expect(getNirfPlacementFallback({...p,placement})).toBeNull();
    });
    it('rejects category swaps and tampered source or numeric fields',()=>{
        for(const mutate of [(d:typeof manifest)=>{d.institutions[0]!.cohorts[0]!.placed=999;},
            (d:typeof manifest)=>{d.institutions[2]!.sourceCategory='Agriculture and Allied Sectors';},
            (d:typeof manifest)=>{Object.assign(d.institutions[0]!.cohorts[0]!,{medianAnnualSalaryInr:240000});},
            (d:typeof manifest)=>{d.institutions[0]!.sourceUrl='https://example.org/';}]){
            const d=structuredClone(manifest);mutate(d);expect(()=>validateGovernmentAgriculturePlacementEvidence(d)).toThrow();
        }
    });
});
