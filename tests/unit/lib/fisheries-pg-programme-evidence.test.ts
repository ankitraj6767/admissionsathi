import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/fisheries-pg-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-3.json';
import {validateFisheriesPgEvidence,matchFisheriesPgEvidence,matchFisheriesPgRelationEvidence} from '@/lib/fisheries-pg-programme-evidence';
describe('CIFE fisheries postgraduate official evidence',()=>{
 it('pins two titles and two ICAR counselling payment facts',()=>{
  const m=validateFisheriesPgEvidence(raw);const g=m.institutions[0];
  expect(g.programmes).toHaveLength(2);expect(g.schedules).toHaveLength(1);expect(g.schedules[0].fees).toHaveLength(2);
 });
 it('keeps historical curriculum credit consistency and intake distinct by specialty',()=>{
  const p=raw.institutions[0].programmes;
  expect(p[0].curriculum).toContain('60 credits');
  expect(p[1].note).toContain('do not reconcile');expect(p[1].note).toContain('no graduation-credit total inferred');
  expect(p.map(x=>x.reportedIntake)).toEqual([12,10]);
  expect(p[0].route).toContain('15.2');expect(p[1].route).toContain('15.1');
  expect(p.every(x=>x.eligibility.includes('four-year B.F.Sc.'))).toBe(true);
 });
 it('separates noncredited registration and credited seat acceptance from university tuition',()=>{
  const s=raw.institutions[0].schedules[0];
  expect(s.fees.map(f=>f.amount)).toEqual([500,10000]);
  expect(s.fees[0].basis).toContain('not adjusted');expect(s.fees[1].basis).toContain('credited');
  expect(s.scope).toContain('not institute tuition');
 });
 it('requires exact published profile and optional active relation provenance',()=>{
  const i=raw.institutions[0].identity;
  const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchFisheriesPgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchFisheriesPgEvidence({...c,...patch})).toBeNull();
  for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
   const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
   expect(matchFisheriesPgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
   expect(matchFisheriesPgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
   expect(matchFisheriesPgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
  expect(()=>validateFisheriesPgEvidence(changed)).toThrow('snapshot differs');
 });
});
