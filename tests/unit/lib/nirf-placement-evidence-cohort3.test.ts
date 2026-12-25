import { describe, expect, it } from 'vitest';
import data from '../../../data/verified/nirf-2025-placement-evidence-cohort3.json';
import {formatNirfMedian,formatNirfPlacementShare,getNirfPlacementFallback,type NirfPlacementEvidence} from '@/lib/nirf-placement-evidence';
function profile(i:NirfPlacementEvidence) {
 return {name:i.institutionName,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,contact:{website:i.officialWebsite},
 dataSourceNote:'NIRF ('+i.sourceId+'): '+i.rankingSource+'. Source reviewed.',placement:{topRecruiters:[]}};
}
describe('third source-only NIRF placement cohort',()=>{
 it('matches each exact reviewed profile, with historical group-specific outcomes only',()=>{
   expect(data.institutions).toHaveLength(14);
   expect(data.institutions.reduce((count,i)=>count+i.cohorts.length,0)).toBe(35);
   for(const i of data.institutions) expect(getNirfPlacementFallback(profile(i))).toEqual(i);
 });
 it('preserves admin-recorded outcomes, including zero and source HTML; no fuzzy matching',()=>{
   const i=data.institutions[0]!,p=profile(i);
   for(const placement of [{averagePackage:0},{medianPackage:500000},{summaryHtml:'Reviewed institution disclosure'},{topRecruiters:['Reviewed']}])
     expect(getNirfPlacementFallback({...p,placement})).toBeNull();
   expect(getNirfPlacementFallback({...p,cityName:'Wrong'})).toBeNull();
   expect(getNirfPlacementFallback({...p,isDeleted:true})).toBeNull();
   expect(getNirfPlacementFallback({...p,dataSourceNote:i.rankingSource})).toBeNull();
   expect(getNirfPlacementFallback({...p,contact:{website:i.officialWebsite+'other'}})).toBeNull();
 });
 it('withholds mismatched salary while preserving same-row counts; displays low and small sample salaries as reported',()=>{
   const spa=data.institutions.find(i=>i.sourceId==='IR-A-U-0627')!;
   const disputed=spa.cohorts.find(r=>r.programmeGroup==='UG 5 years')!;
   expect(formatNirfMedian(disputed)).toBe('Withheld: source discrepancy');
   expect(formatNirfPlacementShare(disputed)).toBe('73.42%');
   const aau=data.institutions.find(i=>i.sourceId==='IR-G-U-0048')!;
   expect(formatNirfMedian(aau.cohorts[0]!)).toBe('₹72,000 / year');
   const shoolini=data.institutions.find(i=>i.sourceId==='IR-O-U-0190')!;
   expect(shoolini.cohorts.find(r=>r.programmeGroup==='UG 5 years')?.notes).toContain('one placed graduate');
 });
});
