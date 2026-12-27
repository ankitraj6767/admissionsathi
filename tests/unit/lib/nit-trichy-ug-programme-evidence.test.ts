import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/nit-trichy-ug-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-3.json';
import {validateNitTrichyUgEvidence,matchNitTrichyUgEvidence,matchNitTrichyUgRelationEvidence} from '@/lib/nit-trichy-ug-programme-evidence';
describe('official NIT Trichy undergraduate evidence',()=>{
 it('pins three titles, one hostel schedule and six facts',()=>{
  const m=validateNitTrichyUgEvidence(raw);const g=m.institutions[0];
  expect(g.programmes).toHaveLength(3);expect(g.schedules).toHaveLength(1);expect(g.schedules.flatMap(s=>s.fees)).toHaveLength(6);
 });
 it('scopes each degree curriculum and entrance paper correctly',()=>{
  const p=raw.institutions[0].programmes;
  expect(p[0].curriculum).toContain('160 credits');expect(p[1].curriculum).toContain('163 credits');expect(p[2].curriculum).toContain('275 credits');
  expect(p[2].curriculum).toContain('professional training is 17 credits');
  expect(p[0].route).toContain('Paper 1');expect(p[2].route).toContain('Paper IIA');
  expect(p[0].eligibility).toContain('technical vocation');expect(p[2].eligibility).toContain('physics, chemistry, mathematics');
  expect(p.every(x=>x.reportedIntake===null)).toBe(true);
 });
 it('keeps first-year hostel fees separate from tuition and later even semester',()=>{
  const s=raw.institutions[0].schedules[0];
  expect(s.catalogueProgrammeNames).toHaveLength(3);
  expect(s.fees.map(f=>f.amount)).toEqual([3600,4000,10650,17700,24000,59950]);
  expect(s.fees[4].basis).toContain('5 months');expect(s.fees[5].basis).toContain('not an additional charge');
  expect(s.note).toContain('January even-semester');
 });
 it('requires exact published profile and optional active relation provenance',()=>{
  const i=raw.institutions[0].identity;
  const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchNitTrichyUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchNitTrichyUgEvidence({...c,...patch})).toBeNull();
  for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
   const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
   expect(matchNitTrichyUgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
   expect(matchNitTrichyUgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
   expect(matchNitTrichyUgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
  expect(()=>validateNitTrichyUgEvidence(changed)).toThrow('snapshot differs');
 });
});
