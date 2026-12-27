import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/iit-delhi-ug-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-1.json';
import {validateIitDelhiUgEvidence,matchIitDelhiUgEvidence,matchIitDelhiUgRelationEvidence} from '@/lib/iit-delhi-ug-programme-evidence';
describe('IIT Delhi 2026–27 programme evidence',()=>{
 it('pins three titles, two new schedules, seven facts and one domestic source reference',()=>{
  const m=validateIitDelhiUgEvidence(raw);const g=m.institutions[0];
  expect(g.programmes).toHaveLength(3);expect(g.schedules).toHaveLength(2);expect(g.schedules.flatMap(s=>s.fees)).toHaveLength(7);expect(g.feeReferences).toHaveLength(1);
 });
 it('scopes programme credit totals and exact campus codes',()=>{
  const p=raw.institutions[0].programmes;
  expect(p[0].curriculum).toContain('142 graded');expect(p[1].curriculum).toContain('148 graded');expect(p[2].curriculum).toContain('154 graded');
  expect(p.every(x=>x.curriculum?.includes('+8 non-graded units'))).toBe(true);
  expect(p.every(x=>x.note.includes('does not label year'))).toBe(true);
  expect(p.every(x=>x.route.includes('Abu Dhabi'))).toBe(true);
 });
 it('separates tentative hostel and mixed-currency continuing fees from tuition guesses',()=>{
  const g=raw.institutions[0],ss=g.schedules;
  expect(ss[0].fees.map(f=>f.amount)).toEqual([7000,15000,36000]);
  expect(ss[0].note).toContain('Hostel cannot be guaranteed');
  expect(ss[1].fees.map(f=>f.currency)).toEqual(['USD','USD','INR','INR']);expect(ss[1].fees.map(f=>f.amount)).toEqual([1000,2000,5750,8600]);
  expect(ss[1].scope).toContain('continuing-student');
  expect(g.feeReferences[0].note).toContain('lacks a printed domestic currency unit');
 });
 it('requires exact published profile and optional active relation provenance',()=>{
  const i=raw.institutions[0].identity;
  const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchIitDelhiUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{cityName:'Abu Dhabi'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchIitDelhiUgEvidence({...c,...patch})).toBeNull();
  for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
   const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
   expect(matchIitDelhiUgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
   expect(matchIitDelhiUgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
   expect(matchIitDelhiUgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
  expect(()=>validateIitDelhiUgEvidence(changed)).toThrow('snapshot differs');
 });
});
