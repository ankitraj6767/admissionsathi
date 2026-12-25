import { describe, expect, it } from 'vitest';
import { getCampusFacilityFallback, validateRankNeutralCampusFacilities, validateRankNeutralCampusFacilitiesCohort2 } from '@/lib/campus-facility-evidence';
import manifest from '../../../data/verified/rank-neutral-campus-facilities-2.json';
import previous from '../../../data/verified/rank-neutral-campus-facilities-1.json';
import third from '../../../data/verified/official-institution-identities-3.json';
function profile(row=manifest.institutions[0]!) {
 const id=third.institutions.find(i=>i.sourceId===row.sourceId)!;
 return {name:row.institutionName,cityName:row.city,stateName:row.state,status:'published',isDeleted:false,
  contact:{website:row.officialWebsite},facilities:[],hostelAvailable:false,
  dataSourceNote:'Official institution identity ('+row.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('third rank-neutral campus identity facility sources',()=>{
 it('matches 12 exact campus identities and 24 descriptions separately from 44 prior ones',()=>{
  const rows=validateRankNeutralCampusFacilitiesCohort2(manifest);
  const old=validateRankNeutralCampusFacilities(previous);
  expect(rows).toHaveLength(12);expect(rows.flatMap(r=>r.items)).toHaveLength(24);
  expect(old).toHaveLength(15);expect(old.flatMap(r=>r.items)).toHaveLength(44);
  expect(new Set([...rows,...old].map(r=>r.sourceId)).size).toBe(27);
  for(const r of rows){
   expect(getCampusFacilityFallback(profile(r))).toEqual(r);
   expect(r).not.toHaveProperty('rankingSource');
   expect(r.items.every(i=>i.reviewedOn==='2026-12-26')).toBe(true);
  }
 });
 it('fails closed on changed source identity, unpublished record, spoof host or marker',()=>{
  const p=profile();
  for(const bad of [{...p,name:p.name+' Other'},{...p,cityName:'Other'},{...p,stateName:'Other'},
   {...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},
   {...p,contact:{website:'https://cujammu.ac.in.evil.example/'}},
   {...p,contact:{website:'https://cujammu.ac.in/other'}},{...p,contact:{website:'http://cujammu.ac.in/'}},
   {...p,dataSourceNote:p.dataSourceNote+' modified'},{...p,dataSourceNote:'Demo data '+p.dataSourceNote},
   {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Campus?')}])expect(getCampusFacilityFallback(bad)).toBeNull();
 });
 it('protects recorded admin facilities and residential indicators, including recorded zero fees',()=>{
  const p=profile();
  expect(getCampusFacilityFallback({...p,facilities:['Admin facility']})).toBeNull();
  for(const edited of [{...p,hostelAvailable:true},{...p,hostelFeeRange:{min:0}},{...p,hostelFeeRange:{max:100}}]){
   const before=structuredClone(edited),r=getCampusFacilityFallback(edited);
   expect(r?.items.some(i=>i.kind==='residence')).toBe(false);expect(r?.items).toHaveLength(2);
   expect(edited).toEqual(before);
  }
 });
 it('keeps historical, transit, named department and distinct academic-site references explicit',()=>{
  const rows=validateRankNeutralCampusFacilitiesCohort2(manifest);
  expect(rows.find(r=>r.sourceId==='issuer-aiims-jammu')!.campusScope).toContain('2023–24 (historical');
  const sindhu=rows.find(r=>r.sourceId==='issuer-sindhu-central-university')!;
  expect(sindhu.campusScope).toContain('operating transit campus');expect(sindhu.items).toHaveLength(1);
  expect(sindhu.items[0]!.kind).toBe('support');
  expect(rows.find(r=>r.sourceId==='issuer-ranchi-university')!.campusScope).toContain('distinct from the Shahid Chowk');
  expect(rows.find(r=>r.sourceId==='issuer-himachal-pradesh-university')!.campusScope).toContain('specific academic department');
  expect(rows.find(r=>r.sourceId==='issuer-dr-harisingh-gour-vishwavidyalaya')!.items.find(i=>i.kind==='accessibility')!.detail).toContain('does not establish');
 });
 it('rejects altered source, capacity number, extra field or duplicate campus',()=>{
  for(const mutate of [
   (d:typeof manifest)=>{d.institutions[0]!.items[0]!.sourceUrl='https://example.com/';},
   (d:typeof manifest)=>{d.institutions[0]!.items[0]!.detail='100 available places';},
   (d:typeof manifest)=>{Object.assign(d.institutions[0]!.items[0]!,{capacity:100});},
   (d:typeof manifest)=>{d.institutions[1]=structuredClone(d.institutions[0]!);},
  ]){const d=structuredClone(manifest);mutate(d);expect(()=>validateRankNeutralCampusFacilitiesCohort2(d)).toThrow();}
 });
});
