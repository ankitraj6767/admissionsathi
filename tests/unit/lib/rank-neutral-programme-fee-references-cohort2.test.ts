import { describe,expect,it,vi } from 'vitest';
import data from '../../../data/verified/rank-neutral-programme-fee-references-2.json';
import prior from '../../../data/verified/rank-neutral-programme-fee-references-1.json';
import third from '../../../data/verified/official-institution-identities-3.json';
import { resolveRankNeutralFeeReferences, validateRankNeutralFeeReferences, validateRankNeutralFeeReferencesCohort2 } from '@/lib/rank-neutral-programme-fee-references';
const ids=third.institutions;
function profile(row=data.rows[0]!){
 const id=ids.find(i=>i.sourceId===row.sourceId)!;
 return {_id:'profile',name:id.name,cityName:id.city,stateName:id.state,status:'published',isDeleted:false,contact:{website:id.website},
   dataSourceNote:'Official institution identity ('+id.sourceId+'): '+id.governmentSource+'. Campus: '+id.locationSource+'. Rank and other metrics not verified.'};
}
describe('third rank-neutral institution official fee source cohort',()=>{
 it('adds 11 exact source-only programme/cycle tuples and 48 published facts, retains first dataset',async()=>{
  const checked=validateRankNeutralFeeReferencesCohort2(data).rows;
  const old=validateRankNeutralFeeReferences(prior).rows;
  expect(checked).toHaveLength(11);expect(checked.flatMap(r=>r.facts)).toHaveLength(48);
  expect(old).toHaveLength(12);expect(old.flatMap(r=>r.facts)).toHaveLength(58);
  expect(new Set(checked.map(r=>r.sourceId)).size).toBe(6);
  for(const row of checked){
   expect(await resolveRankNeutralFeeReferences(profile(row),[],async()=>false)).toContainEqual(row);
   expect(row.facts.every(f=>f.currency==='INR'&&f.amount>=0&&f.period&&f.category&&!('total' in f))).toBe(true);
  }
 });
 it('does not read uncertain or mismatched identities, populated relations or editor fee including zero',async()=>{
  const p=profile(),exists=vi.fn(async()=>false);
  for(const invalid of [{...p,cityName:'Wrong'},{...p,stateName:'Wrong'},{...p,dataSourceNote:p.dataSourceNote+' changed'},{...p,status:'draft'},
   {...p,isDeleted:true},{...p,isDeleted:undefined},{...p,contact:{website:'https://aiimsjammu.edu.in.evil.example/'}},{...p,feeRange:{min:0}},{...p,feeRange:{max:1}},{...p,courses:['admin']}])
   expect(await resolveRankNeutralFeeReferences(invalid,[],exists)).toEqual([]);
  expect(await resolveRankNeutralFeeReferences(p,[{courseName:'Editor programme'}],exists)).toEqual([]);
  expect(exists).not.toHaveBeenCalled();
 });
 it('requires explicit false from any-status relation read',async()=>{
  const p=profile();
  expect(await resolveRankNeutralFeeReferences(p,[],async()=>true)).toEqual([]);
  expect(await resolveRankNeutralFeeReferences(p,[],async()=>null)).toEqual([]);
  expect(await resolveRankNeutralFeeReferences(p,[],async()=>{throw Error('read failed');})).toEqual([]);
  expect(await resolveRankNeutralFeeReferences(p,[],async()=>false)).toHaveLength(1);
 });
 it('preserves fee components, grouped academic years, refundable uncertainty, and constituent-campus application-only charge',()=>{
  const rows=validateRankNeutralFeeReferencesCohort2(data).rows;
  const aiims=rows.find(r=>r.sourceId==='issuer-aiims-jammu')!;
  expect(aiims.historical).toBe(true);
  expect(aiims.facts.find(f=>f.label==='Caution money')!.refundable).toBeUndefined();
  expect(aiims.facts.find(f=>f.label==='Tuition fee')!.period).toContain('recurring cadence not separately stated');
  const cu=rows.find(r=>r.programmeName.includes('Avionics'))!;
  expect(cu.facts.find(f=>f.label.includes('combined'))!.amount).toBe(105000);
  expect(cu.facts.find(f=>f.label.includes('combined'))!.period).toContain('year I–IV');
  const hsg=rows.filter(r=>r.sourceId==='issuer-dr-harisingh-gour-vishwavidyalaya');
  expect(hsg).toHaveLength(3);
  expect(hsg.every(r=>r.facts.find(f=>f.label==='Caution money')?.refundable===true)).toBe(true);
  expect(hsg.find(r=>r.programmeName.includes('Pharmacy'))!.facts.some(f=>f.label.includes('Professional'))).toBe(false);
  const ig=rows.filter(r=>r.sourceId==='issuer-indira-gandhi-national-tribal-university');
  expect(ig.every(r=>r.historical&&r.facts.find(f=>f.label==='Library caution money')?.refundable===undefined)).toBe(true);
  const pat=rows.filter(r=>r.sourceId==='issuer-patna-university');
  expect(pat).toHaveLength(2);
  expect(pat.every(r=>r.facts.length===1&&r.facts[0]!.label==='Application fee'&&r.facts[0]!.amount===1100)).toBe(true);
  expect(pat.map(r=>r.sourceScope).join(' ')).toContain('B.N. College');expect(pat.map(r=>r.sourceScope).join(' ')).toContain('Magadh Mahila College');
 });
 it('rejects altered amount, source, derived total, refund claim and programme mismatch',()=>{
  for(const mutate of [
   (d:typeof data)=>{d.rows[0]!.facts[0]!.amount=1;},
   (d:typeof data)=>{d.rows[0]!.sourceUrl='https://fake.example/';},
   (d:typeof data)=>{Object.assign(d.rows[0]!.facts[0]!,{total:100});},
   (d:typeof data)=>{Object.assign(d.rows[0]!.facts[0]!,{refundable:true});},
   (d:typeof data)=>{d.rows[0]!.programmeName='Other degree';},
  ]){const d=structuredClone(data);mutate(d);expect(()=>validateRankNeutralFeeReferencesCohort2(d)).toThrow();}
 });
});
