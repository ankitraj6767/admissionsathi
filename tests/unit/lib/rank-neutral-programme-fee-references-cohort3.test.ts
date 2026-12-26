import {describe,it,expect,vi} from 'vitest';
import source from '../../../data/verified/rank-neutral-programme-fee-references-3.json';
import fourth from '../../../data/verified/official-institution-identities-4.json';
import fifth from '../../../data/verified/official-institution-identities-5.json';
import { resolveRankNeutralFeeReferences,validateRankNeutralFeeReferencesCohort3 } from '@/lib/rank-neutral-programme-fee-references';
function profile(row=source.rows[0]!){
 const i=[...fourth.institutions,...fifth.institutions].find(i=>i.sourceId===row.sourceId)!;
 return {_id:'reviewed',name:i.name,cityName:i.city,stateName:i.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('specialist government fee source reference cohort',()=>{
 it('validates 12 exact source-only programme and batch tuples with 54 component facts',async()=>{
   const rows=validateRankNeutralFeeReferencesCohort3(source).rows;expect(rows).toHaveLength(12);expect(rows.flatMap(r=>r.facts)).toHaveLength(54);
   for(const row of rows){expect(await resolveRankNeutralFeeReferences(profile(row),[],async()=>false)).toContainEqual(row);expect(row.facts.every(f=>f.currency==='INR'&&!('total' in f))).toBe(true);}
 });
 it('rejects unresolved or mismatched identities and protects all stored and admin fee fields including zero',async()=>{
   const p=profile(),read=vi.fn(async()=>false);
   for(const bad of [{...p,ownership:'Private'},{...p,ownership:undefined},{...p,status:'draft'},{...p,isDeleted:true},{...p,cityName:'Wrong'},{...p,contact:{website:p.contact.website+'wrong'}},{...p,dataSourceNote:p.dataSourceNote+' changed'},{...p,feeRange:{min:0}},{...p,feeRange:{max:1}},{...p,courses:['editor']}])expect(await resolveRankNeutralFeeReferences(bad,[],read)).toEqual([]);
   expect(await resolveRankNeutralFeeReferences(p,[{courseName:'Editor'}],read)).toEqual([]);expect(read).not.toHaveBeenCalled();
   for(const result of [true,null])expect(await resolveRankNeutralFeeReferences(p,[],async()=>result)).toEqual([]);
   expect(await resolveRankNeutralFeeReferences(p,[],async()=>{throw Error('unavailable');})).toEqual([]);
 });
 it('distinguishes historical and existing cohorts, explicit deposit refund and ambiguous cadence',()=>{
   const get=(id:string)=>validateRankNeutralFeeReferencesCohort3(source).rows.find(r=>r.sourceId===id)!;
   expect(get('issuer-iiser-pune').facts.find(f=>f.label==='Caution deposits')).toMatchObject({amount:10000,refundable:true});
   expect(get('issuer-iiser-mohali').historical).toBe(true);
   expect(get('issuer-iiser-thiruvananthapuram').academicCycle).toContain('2026 BS-MS batch');
   expect(get('issuer-iiser-bhopal').facts.every(f=>f.provisional)).toBe(true);
   expect(get('issuer-aiims-kalyani').facts.find(f=>f.label==='Caution money')?.refundable).toBeUndefined();
   expect(get('issuer-aiims-kalyani').facts.find(f=>f.label==='Tuition fee')?.period).toContain('recurrence not separately stated');
   expect(get('issuer-nid-assam').facts[0]?.period).toContain('no individual semester split');
 });
 it('rejects altered amounts, source, refund claim or inferred total',()=>{
   for(const change of [{amount:1},{refundable:false},{total:100000}]){const d=structuredClone(source);Object.assign(d.rows[0]!.facts[0]!,change);expect(()=>validateRankNeutralFeeReferencesCohort3(d)).toThrow();}
   const d=structuredClone(source);d.rows[0]!.sourceUrl='https://fake.example/';expect(()=>validateRankNeutralFeeReferencesCohort3(d)).toThrow();
 });
});
