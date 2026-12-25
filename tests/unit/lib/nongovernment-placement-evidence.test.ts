import {describe,expect,it} from 'vitest';
import manifest from '../../../data/verified/nongovernment-nirf-placement-evidence-1.json';
import catalogue from '../../../data/verified/official-nongovernment-institution-identities-1.json';
import {getNongovernmentPlacementFallback,validateNongovernmentPlacementEvidence} from '@/lib/nongovernment-placement-evidence';
import {getNirfPlacementFallback,formatNirfMedian,formatNirfPlacementShare} from '@/lib/nirf-placement-evidence';
function profile(row=manifest.institutions[0]!){
    const id=catalogue.institutions.find(i=>i.sourceId===row.sourceId)!;
    return {name:id.name,cityName:id.city,stateName:id.state,ownership:id.ownership,status:'published',isDeleted:false,contact:{website:id.website},
        placement:{topRecruiters:[] as string[]},dataSourceNote:'Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('private/deemed institutional NIRF submitted outcomes',()=>{
    it('validates 6 institutions and 20 cohorts with explicit submission edition not ranking',()=>{
        const d=validateNongovernmentPlacementEvidence(manifest);
        expect(d.institutions).toHaveLength(6);expect(d.institutions.flatMap(r=>r.cohorts)).toHaveLength(20);
        expect(d.institutions.filter(r=>r.ownership==='Deemed')).toHaveLength(2);
        for(const r of d.institutions){
            expect(getNirfPlacementFallback(profile(r))).toEqual(r);
            expect(r).not.toHaveProperty('rankingSource');expect(r).not.toHaveProperty('rank');
            for(const c of r.cohorts){
                expect(c.medianAnnualSalaryInr).toBeNull();
                expect(c.placementSharePercent).toBe(Math.round(c.placed/c.graduatingInMinimumTime*10000)/100);
                expect(c.graduationAcademicYear).toBe(r.submissionEdition===2026?'2024-25':'2023-24');
            }
        }
    });
    it('retains source counts, zero and missing annual median honestly',()=>{
        const d=validateNongovernmentPlacementEvidence(manifest);
        const rgu=d.institutions.find(r=>r.sourceId.includes('royal-global'))!;
        expect(rgu.cohorts[0]).toMatchObject({graduatingInMinimumTime:763,placed:429,selectedForHigherStudies:286});
        expect(formatNirfPlacementShare(rgu.cohorts[0]!)).toBe('56.23%');
        expect(formatNirfMedian(rgu.cohorts[0]!)).toContain('period not stated');
        const m=d.institutions.find(r=>r.sourceId.includes('martin-luther'))!;
        expect(m.cohorts.every(c=>c.placed===0&&c.medianStatus==='not-applicable-zero-placed')).toBe(true);
        expect(formatNirfMedian(m.cohorts[0]!)).toContain('zero placed');
        expect(d.institutions.find(r=>r.sourceId.includes('koneru'))?.sourceScope).toContain('No campus-specific split');
    });
    it('blocks wrong ownership, unpublished identity and spoofed marker/website',()=>{
        const p=profile();
        for(const invalid of [{...p,ownership:undefined},{...p,ownership:'Government'},{...p,ownership:'Deemed'},{...p,status:'draft'},
            {...p,isDeleted:true},{...p,isDeleted:undefined},{...p,name:p.name+' Other'},{...p,cityName:'Other'},
            {...p,dataSourceNote:p.dataSourceNote+' extra'},{...p,dataSourceNote:'Demo data '+p.dataSourceNote},{...p,contact:{website:'https://rgu.ac.evil.example/'}}]){
            expect(getNongovernmentPlacementFallback(invalid)).toBeNull();expect(getNirfPlacementFallback(invalid)).toBeNull();
        }
    });
    it('protects editor content, including explicit zero',()=>{
        const p=profile();
        for(const placement of [{highestPackage:0},{placementPercentage:0},{medianPackage:0},{averagePackage:0},{summaryHtml:'Recorded data'},{topRecruiters:['Editor recorded recruiter']}]){
            const edited={...p,placement},before=structuredClone(edited);
            expect(getNirfPlacementFallback(edited)).toBeNull();expect(edited).toEqual(before);
        }
    });
    it('rejects incorrect calculated share, tampered counts, false annual salary or source',()=>{
        for(const mutate of [(d:typeof manifest)=>{d.institutions[0]!.cohorts[0]!.placed=999;},(d:typeof manifest)=>{d.institutions[0]!.cohorts[0]!.placementSharePercent=99;},
            (d:typeof manifest)=>{Object.assign(d.institutions[0]!.cohorts[0]!,{medianAnnualSalaryInr:625000});},(d:typeof manifest)=>{d.institutions[0]!.sourceUrl='https://unknown.example/';},
            (d:typeof manifest)=>{Object.assign(d.institutions[0]!,{rank:1});}]){const d=structuredClone(manifest);mutate(d);expect(()=>validateNongovernmentPlacementEvidence(d)).toThrow();}
    });
});
