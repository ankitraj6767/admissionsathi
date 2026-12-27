import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/rlbcau-ug-programme-evidence-2026-27.json';
import {validateRlbcauUgEvidence,matchRlbcauUgEvidence} from '@/lib/rlbcau-ug-programme-evidence';
describe('RLBCAU Jhansi source-only undergraduate evidence',()=>{
 it('pins three exact reviewed rank-neutral titles',()=>{
  const m=validateRlbcauUgEvidence(raw);
  expect(m.programmes.map(p=>p.catalogueProgrammeName)).toEqual(['B.Sc. (Hons.) Agriculture','B.Sc. (Hons.) Horticulture','B.Sc. (Hons.) Forestry']);
 });
 it('distinguishes course archives from current degree completion requirements',()=>{
  expect(raw.programmes[0].curriculum).toContain('20 weeks, 20 credit hours');
  expect(raw.programmes[1].curriculum).toContain('24-week');
  expect(raw.programmes[2].curriculum).toContain('no current degree completion total');
  expect(raw.programmes.every(p=>p.note.includes('no verified effective-batch label'))).toBe(true);
 });
 it('keeps 2026 general route and earlier annexure conditions separate',()=>{
  for(const p of raw.programmes){
   expect(p.route).toContain('100% of university seats');
   expect(p.eligibility).toContain('headed 2025–26');
   expect(p.note).toContain('capacity counts intentionally omitted');
   expect(p).not.toHaveProperty('reportedIntake');
  }
 });
 it('requires exact whole rank-neutral source note, published identity and ownership',()=>{
  const i=raw.identity,c={_id:'id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchRlbcauUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{isDeleted:true},{dataSourceNote:c.dataSourceNote+' Additional'},{dataSourceNote:'Previous '+c.dataSourceNote},{contact:{website:'https://example.com/'}}])expect(matchRlbcauUgEvidence({...c,...patch})).toBeNull();
 });
 it('rejects unreviewed snapshot changes',()=>{
  const m=structuredClone(raw);m.programmes[0].eligibility+=' invented';
  expect(()=>validateRlbcauUgEvidence(m)).toThrow('snapshot differs');
 });
});
