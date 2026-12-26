import { describe,expect,it } from 'vitest';
import { getCampusFacilityFallback,validateRankNeutralCampusFacilitiesCohort4 } from '@/lib/campus-facility-evidence';
import manifest from '../../../data/verified/rank-neutral-campus-facilities-4.json';
import catalogue from '../../../data/verified/official-institution-identities-5.json';
function profile(r=manifest.institutions[0]!){
 const i=catalogue.institutions.find(i=>i.sourceId===r.sourceId)!;
 return {name:r.institutionName,cityName:r.city,stateName:r.state,ownership:'Government',status:'published',isDeleted:false,facilities:[],hostelAvailable:false,contact:{website:r.officialWebsite},
 dataSourceNote:'Official institution identity ('+r.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('identity cohort5 campus source evidence',()=>{
 it('matches exact institution scope and descriptions without inventing capacity',()=>{
  const rows=validateRankNeutralCampusFacilitiesCohort4(manifest);
  expect(rows).toHaveLength(15);expect(rows.flatMap(r=>r.items)).toHaveLength(26);
  for(const row of rows){expect(getCampusFacilityFallback(profile(row))).toEqual(row); expect(row).not.toHaveProperty('rankingSource');}
 });
 it('fails closed on wrong ownership, unpublished geography, source marker or website',()=>{
  const x=profile();
  for(const bad of [{...x,ownership:'Private'},{...x,ownership:undefined},{...x,status:'draft'},{...x,isDeleted:true},{...x,cityName:'Other'},{...x,contact:{website:x.contact.website+'other'}},{...x,dataSourceNote:x.dataSourceNote+' other'}])expect(getCampusFacilityFallback(bad)).toBeNull();
 });
 it('preserves administrator facilities and hostel fields including zero recorded fees',()=>{
  const row=manifest.institutions.find(r=>r.sourceId==='issuer-iiser-pune')!;
  const x=profile(row);expect(getCampusFacilityFallback({...x,facilities:['Editor entry']})).toBeNull();
  expect(getCampusFacilityFallback({...x,hostelAvailable:true})?.items).toHaveLength(2);
  expect(getCampusFacilityFallback({...x,hostelFeeRange:{min:0}})?.items).toHaveLength(2);
 });
 it('does not represent planned library infrastructure as completed or historical access as current',()=>{
  expect(getCampusFacilityFallback(profile(manifest.institutions.find(r=>r.sourceId==='issuer-iiser-berhampur')!))?.items[0]?.detail).toContain('completion is not established');
  expect(manifest.institutions.find(r=>r.sourceId==='issuer-kerala-veterinary-animal-sciences-university')?.campusScope).toContain('historical');
  for(const change of ['sourceUrl','detail']){const altered=structuredClone(manifest);Object.assign(altered.institutions[0]!.items[0]!,{[change]:'https://example.com/'});expect(()=>validateRankNeutralCampusFacilitiesCohort4(altered)).toThrow();}
 });
});
