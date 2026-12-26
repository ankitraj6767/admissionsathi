import {describe,it,expect,vi} from 'vitest';
import source from '../../../data/verified/rank-neutral-programme-fee-references-6.json';
import fourth from '../../../data/verified/official-institution-identities-4.json';
import fifth from '../../../data/verified/official-institution-identities-5.json';
import { resolveRankNeutralFeeReferences,validateRankNeutralFeeReferencesCohort6 } from '@/lib/rank-neutral-programme-fee-references';
function profile(row=source.rows[0]!){
 const i=[...fourth.institutions,...fifth.institutions].find(i=>i.sourceId===row.sourceId)!;
 return {_id:'reviewed',name:i.name,cityName:i.city,stateName:i.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('remaining specialist fee reference cohort',()=>{
 it('pins nine historical programme-specific or expressly shared schedule tuples and 39 selected components',async()=>{
   const rows=validateRankNeutralFeeReferencesCohort6(source).rows;expect(rows).toHaveLength(9);expect(rows.flatMap(r=>r.facts)).toHaveLength(39);
   for(const row of rows){expect(row.historical).toBe(true);expect(await resolveRankNeutralFeeReferences(profile(row),[],async()=>false)).toContainEqual(row);}
 });
 it('preserves scope, dated cadence, source-confirmed refunds and unknown collection cadence',()=>{
   const rows=validateRankNeutralFeeReferencesCohort6(source).rows;
   const get=(id:string)=>rows.find(r=>r.sourceId===id)!;
   expect(get('issuer-nid-ahmedabad').facts[0]?.period).toContain('cadence not separately stated');
   expect(get('issuer-central-university-kerala').facts.find(f=>f.label==='Library caution deposit')?.refundable).toBe(true);
   expect(get('issuer-iiser-bhopal').facts.every(f=>f.provisional===true)).toBe(true);
   expect(get('issuer-iiser-pune').sourceNotes.join(' ')).toContain('not a subject-specific fee quote');
 });
 it('rejects uncertain relation read, wrong institution, admin zero or source mutation',async()=>{
    const p=profile(),read=vi.fn(async()=>false);
    for(const bad of [{...p,ownership:'Private'},{...p,ownership:undefined},{...p,status:'draft'},{...p,isDeleted:true},{...p,feeRange:{min:0}},{...p,courses:['existing']}])expect(await resolveRankNeutralFeeReferences(bad,[],read)).toEqual([]);
    expect(read).not.toHaveBeenCalled();expect(await resolveRankNeutralFeeReferences(p,[],async()=>null)).toEqual([]);
    const altered=structuredClone(source);altered.rows[0]!.facts[0]!.amount=0;expect(()=>validateRankNeutralFeeReferencesCohort6(altered)).toThrow();
 });
});
