import {describe,it,expect,vi} from 'vitest';
import source from '../../../data/verified/rank-neutral-programme-fee-references-4.json';
import fourth from '../../../data/verified/official-institution-identities-4.json';
import fifth from '../../../data/verified/official-institution-identities-5.json';
import {resolveRankNeutralFeeReferences,validateRankNeutralFeeReferencesCohort4} from '@/lib/rank-neutral-programme-fee-references';
function profile(row=source.rows[0]!){
 const i=[...fourth.institutions,...fifth.institutions].find(i=>i.sourceId===row.sourceId)!;
 return {_id:'reviewed',name:i.name,cityName:i.city,stateName:i.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('medical, agricultural and teacher education fee reference cohort',()=>{
 it('pins 13 exact programme/batch tuples and 62 component facts',async()=>{
   const rows=validateRankNeutralFeeReferencesCohort4(source).rows;expect(rows).toHaveLength(13);expect(rows.flatMap(r=>r.facts)).toHaveLength(62);
   for(const row of rows){expect(await resolveRankNeutralFeeReferences(profile(row),[],async()=>false)).toContainEqual(row);expect(row.facts.every(f=>f.currency==='INR'&&!('total' in f))).toBe(true);}
 });
 it('preserves explicit cadence and categories without invented refund, annual or total claims',()=>{
   const rows=validateRankNeutralFeeReferencesCohort4(source).rows;
   const one=(id:string)=>rows.find(r=>r.sourceId===id)!;
   expect(one('issuer-aiims-bathinda').facts).toHaveLength(1);
   expect(one('issuer-aiims-bibinagar').facts.find(f=>f.label==='Tuition fee')?.period).toContain('one-time');
   expect(one('issuer-rani-lakshmi-bai-central-agricultural-university').facts.find(f=>f.label.includes('Caution'))).toMatchObject({amount:720,refundable:true});
   expect(one('issuer-jawaharlal-nehru-krishi-vishwa-vidyalaya').facts.find(f=>f.label==='Tuition fee (free seat)')?.amount).toBe(10470);
   expect(one('issuer-english-foreign-languages-university').facts.filter(f=>f.label==='Student welfare fund').map(f=>f.amount)).toEqual([1177,171]);
   expect(one('issuer-maulana-azad-national-urdu-university').facts.find(f=>f.label==='Tuition')?.category).toContain('girls/PWD separate totals');
 });
 it('fails closed on unverified zero-relation read, wrong ownership or admin fee including zero',async()=>{
   const p=profile(),read=vi.fn(async()=>false);for(const invalid of [{...p,ownership:'Private'},{...p,ownership:undefined},{...p,status:'draft'},{...p,isDeleted:true},{...p,feeRange:{min:0}},{...p,courses:['editor']}])expect(await resolveRankNeutralFeeReferences(invalid,[],read)).toEqual([]);
   expect(await resolveRankNeutralFeeReferences(p,[{editor:true}],read)).toEqual([]);expect(read).not.toHaveBeenCalled();
   expect(await resolveRankNeutralFeeReferences(p,[],async()=>null)).toEqual([]);expect(await resolveRankNeutralFeeReferences(p,[],async()=>true)).toEqual([]);
 });
 it('rejects altered amount, programme, currency, refund or source',()=>{
    for(const change of [{amount:0},{currency:'USD'},{refundable:true},{total:5000}]){const d=structuredClone(source);Object.assign(d.rows[0]!.facts[0]!,change);expect(()=>validateRankNeutralFeeReferencesCohort4(d)).toThrow();}
    const d=structuredClone(source);d.rows[0]!.programmeName='Unknown programme';expect(()=>validateRankNeutralFeeReferencesCohort4(d)).toThrow();
 });
});
