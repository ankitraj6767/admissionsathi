import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/ranked-programme-fee-references-r61.json';
import additional from '../../../data/verified/ranked-programme-fee-references-r64.json';
import {validateRankedProgrammeFeeReview,matchRankedProgrammeFeeReview,validateAdditionalRankedProgrammeFeeReview} from '@/lib/ranked-programme-fee-review';
const profile=(i:typeof raw.institutions[number]['identity'])=>({_id:'profile',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,contact:{website:i.website},status:'published',isDeleted:false,dataSourceNote:`Reviewed identity (${i.sourceId}): ${i.rankingSource}. Independent evidence.`});
describe('reviewed ranked source-only references',()=>{
 it('pins all 5 identities, 12 programmes, 11 schedules, 55 facts and 6 printed aggregates',()=>{
  const m=validateRankedProgrammeFeeReview(raw),p=m.institutions.flatMap(g=>g.programmes),s=p.flatMap(v=>v.feeSchedules),f=s.flatMap(v=>v.facts);
  expect(m.institutions).toHaveLength(5);expect(p).toHaveLength(12);expect(s).toHaveLength(11);expect(f).toHaveLength(55);expect(f.filter(v=>v.issuerPrintedAggregate)).toHaveLength(6);
  expect(p.filter(v=>v.admissionReference.applicationFee)).toHaveLength(4);
  for(const g of m.institutions)expect(matchRankedProgrammeFeeReview(profile(g.identity),0)?.group.identity.sourceId).toBe(g.identity.sourceId);
 });
 it('fails closed for wrong profile status, source, identity, active or unavailable programme read',()=>{
  const i=raw.institutions[0]!.identity,p=profile(i);
  for(const candidate of [{...p,status:'draft'},{...p,isDeleted:true},{...p,name:'Other'}, {...p,cityName:'Other'}, {...p,ownership:'Private'}, {...p,contact:{website:'https://example.org'}}, {...p,dataSourceNote:'demo '+p.dataSourceNote},{...p,dataSourceNote:'Unreviewed'}])expect(matchRankedProgrammeFeeReview(candidate,0)).toBeNull();
  expect(matchRankedProgrammeFeeReview(p,1)).toBeNull();expect(matchRankedProgrammeFeeReview(p,null)).toBeNull();
 });
 it('rejects altered amount, source URL or currency and withholds Shillong money',()=>{
  for(const mutate of [
    (v:typeof raw)=>{v.institutions[0]!.programmes[0]!.feeSchedules[0]!.facts[0]!.amount=1;},
    (v:typeof raw)=>{v.institutions[0]!.programmes[0]!.programmeSources[0]!.url='https://example.org';},
    (v:typeof raw)=>{v.institutions[0]!.programmes[0]!.feeSchedules[0]!.facts[0]!.currency='USD';}
  ]){const modified=structuredClone(raw);mutate(modified);expect(()=>validateRankedProgrammeFeeReview(modified)).toThrow();}
  const shillong=raw.institutions.find(g=>g.identity.sourceId==='IR-M-S-8937')!;
  expect(shillong.programmes[0]!.feeSchedules).toHaveLength(0);
 });
});

describe('additional exact ranked programme references',()=>{
 it('pins a distinct cohort of four institutions/six programmes/28 facts without changing prior envelope',()=>{
  const m=validateAdditionalRankedProgrammeFeeReview(additional);
  const p=m.institutions.flatMap(g=>g.programmes),f=p.flatMap(v=>v.feeSchedules.flatMap(s=>s.facts));
  expect(m.institutions).toHaveLength(4);expect(p).toHaveLength(6);expect(f).toHaveLength(28);expect(f.filter(v=>v.issuerPrintedAggregate)).toHaveLength(6);
  expect(f.filter(v=>v.amount===0)).toHaveLength(1);expect(f.find(v=>v.amount===0)?.category).toBe('SC/ST');
  for(const g of m.institutions){const c=profile(g.identity);expect(matchRankedProgrammeFeeReview(c,0)?.group.identity.sourceId).toBe(g.identity.sourceId);expect(matchRankedProgrammeFeeReview(c,null)).toBeNull();expect(matchRankedProgrammeFeeReview(c,1)).toBeNull();}
  expect(()=>validateRankedProgrammeFeeReview(additional)).toThrow();expect(()=>validateAdditionalRankedProgrammeFeeReview(raw)).toThrow();
 });
 it('refuses a mutated fee, identity/campus, source path, category or cycle',()=>{
  const mutate=[(v:typeof additional)=>{v.institutions[0]!.identity.city='Unnao';},(v:typeof additional)=>{v.institutions[0]!.programmes[0]!.feeSchedules[0]!.facts[0]!.amount=1;},(v:typeof additional)=>{v.institutions[0]!.programmes[0]!.programmeSources[0]!.url='https://www.culko.in/';},(v:typeof additional)=>{v.institutions[1]!.programmes[0]!.feeSchedules[0]!.cycle='2027–28';}];
  for(const fn of mutate){const m=structuredClone(additional);fn(m);expect(()=>validateAdditionalRankedProgrammeFeeReview(m)).toThrow();}
  const c=profile(additional.institutions[0]!.identity);expect(matchRankedProgrammeFeeReview({...c,name:'Central University of Punjab'},0)).toBeNull();expect(matchRankedProgrammeFeeReview({...c,cityName:'Unnao'},0)).toBeNull();expect(matchRankedProgrammeFeeReview({...c,contact:{website:'https://www.culko.in/'}},0)).toBeNull();
 });
});
