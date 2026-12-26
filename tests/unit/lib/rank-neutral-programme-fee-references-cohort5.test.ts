import {describe,it,expect,vi} from 'vitest';
import source from '../../../data/verified/rank-neutral-programme-fee-references-5.json';
import fourth from '../../../data/verified/official-institution-identities-4.json';
import fifth from '../../../data/verified/official-institution-identities-5.json';
import { resolveRankNeutralFeeReferences,validateRankNeutralFeeReferencesCohort5 } from '@/lib/rank-neutral-programme-fee-references';
function profile(row=source.rows[0]!){
 const i=[...fourth.institutions,...fifth.institutions].find(i=>i.sourceId===row.sourceId)!;
 return {_id:'reviewed',name:i.name,cityName:i.city,stateName:i.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('state-authority and university fee source cohort',()=>{
 it('pins 10 reviewed programme/campus tuples and 49 facts including seven state schedule references',async()=>{
  const rows=validateRankNeutralFeeReferencesCohort5(source).rows;expect(rows).toHaveLength(10);expect(rows.flatMap(r=>r.facts)).toHaveLength(49);
  for(const row of rows)expect(await resolveRankNeutralFeeReferences(profile(row),[],async()=>false)).toContainEqual(row);
  const state=rows.filter(r=>r.sourceUrl.includes('UG_Prospectus26_27_english.pdf'));
  expect(state).toHaveLength(7);expect(state.every(row=>row.sourceScope.includes('state admission code')&&row.facts.find(f=>f.label==='College caution money')?.refundable===true)).toBe(true);
  expect(state.every(row=>row.facts.find(f=>f.label==='Tuition fee')?.period==='I term and II term, each as listed')).toBe(true);
 });
 it('only accepts the pinned state authority source, not arbitrary institutional alias or campus',()=>{
  for(const change of [{sourceUrl:'https://vnmkv.ac.in/other.pdf'},{sourceUrl:'https://fake.example/'},{sourceScope:'Any campus'}]){
   const d=structuredClone(source);Object.assign(d.rows[3]!,change);expect(()=>validateRankNeutralFeeReferencesCohort5(d)).toThrow();
  }
 });
 it('preserves historical veterinary programme/year scope and refund ambiguity',()=>{
  const rows=validateRankNeutralFeeReferencesCohort5(source).rows,v=rows.find(r=>r.programmeName.includes('Veterinary Science'))!;
  expect(v.historical).toBe(true);expect(v.facts.find(f=>f.label==='College caution deposit')?.refundable).toBeUndefined();
  expect(v.facts.filter(f=>f.label==='Tuition fee').map(f=>f.amount)).toEqual([20790,31185]);
 });
 it('rejects source fallback with any stored relation, uncertain read, changed identity or admin fee',async()=>{
   const p=profile(),read=vi.fn(async()=>false);
   for(const invalid of [{...p,ownership:'Private'},{...p,ownership:undefined},{...p,status:'draft'},{...p,isDeleted:true},{...p,cityName:'Wrong'},{...p,feeRange:{min:0}},{...p,courses:['editor']}])expect(await resolveRankNeutralFeeReferences(invalid,[],read)).toEqual([]);
   expect(read).not.toHaveBeenCalled();expect(await resolveRankNeutralFeeReferences(p,[],async()=>null)).toEqual([]);expect(await resolveRankNeutralFeeReferences(p,[],async()=>true)).toEqual([]);
 });
});
