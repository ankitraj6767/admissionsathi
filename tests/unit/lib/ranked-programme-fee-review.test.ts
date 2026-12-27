import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/ranked-programme-fee-references-r61.json';
import {validateRankedProgrammeFeeReview,matchRankedProgrammeFeeReview} from '@/lib/ranked-programme-fee-review';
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
