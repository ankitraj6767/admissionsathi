import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/specialized-management-programme-evidence-2026-29.json';
import parents from '../../../data/verified/programmes-1.json';
import {validateSpecializedManagementEvidence,matchSpecializedManagementEvidence,matchSpecializedManagementRelationEvidence} from '@/lib/specialized-management-programme-evidence';
describe('official IIMA and IIMK management and finance evidence',()=>{
 it('pins four titles and two scoped fee facts',()=>{
  const m=validateSpecializedManagementEvidence(raw);expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(4);
  expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(2);expect(m.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(2);
 });
 it('separates foreign, domestic and one-year programme requirements',()=>{
  const p=raw.institutions[0].programmes;
  expect(p[0].eligibility).toContain('age ≥19');expect(p[0].eligibility).toContain('Focus ≥645');
  expect(p[1].eligibility).toContain('age ≥25');expect(p[1].eligibility).toContain('≥4 years');
  expect(p[0].curriculum).toContain('23.80 credits');expect(p[1].curriculum).toContain('Six-term');
 });
 it('keeps foreign application and historical programme fee distinct with no INR projection',()=>{
  const s=raw.institutions[0].schedules;
  expect(s.map(x=>x.cycle)).toEqual(['2027–29','2026–28']);expect(s.map(x=>x.fees[0].amount)).toEqual([200,50000]);
  expect(s.every(x=>x.fees[0].currency==='USD')).toBe(true);
  expect(s[1].note).toContain('Do not infer a 2027–29 fee');
  expect(raw.institutions[1].schedules).toEqual([]);
  expect(raw.institutions[1].programmes[0].eligibility).toContain('85/75');
  expect(raw.institutions[1].programmes[1].eligibility).toContain('85/80/70');
  expect(raw.institutions[1].programmes[1].curriculum).toContain('2023 admission');
 });
 it('requires exact published institution and optional relation provenance',()=>{
  for(const g of raw.institutions){
   const i=g.identity;const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
   expect(matchSpecializedManagementEvidence(c)?.identity.sourceId).toBe(i.sourceId);
   for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchSpecializedManagementEvidence({...c,...patch})).toBeNull();
   for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
    const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
    expect(matchSpecializedManagementRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
    expect(matchSpecializedManagementRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
    expect(matchSpecializedManagementRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
   }
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
  expect(()=>validateSpecializedManagementEvidence(changed)).toThrow('snapshot differs');
 });
});
