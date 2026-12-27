import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/agriculture-ug-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-2.json';
import {validateAgricultureUgEvidence,matchAgricultureUgEvidence,matchAgricultureUgRelationEvidence} from '@/lib/agriculture-ug-programme-evidence';
describe('official TNAU agriculture and biotechnology evidence',()=>{
 it('pins three titles, three schedules and 23 exact fee facts',()=>{
  const m=validateAgricultureUgEvidence(raw); const g=m.institutions[0];
  expect(g.programmes).toHaveLength(3);expect(g.schedules).toHaveLength(3);expect(g.schedules.flatMap(s=>s.fees)).toHaveLength(23);
 });
 it('keeps Coimbatore general quota and supernumerary total distinct',()=>{
  const p=raw.institutions[0].programmes;
  expect(p.map(x=>x.reportedIntake)).toEqual([124,78,30]);
  expect(p[0].note).toContain('231');expect(p[1].note).toContain('104');expect(p[2].note).toContain('40');
  expect(p[0].note).toContain('Tamil-medium programme separate');expect(p.every(x=>x.duration.includes('8 semesters'))).toBe(true);
 });
 it('separates science/self-supporting fee and credited payment',()=>{
  const ss=raw.institutions[0].schedules;
  expect(ss[0].fees.map(f=>f.amount)).toEqual([600,300]);
  expect(ss[1].fees.find(f=>f.label==='Semester fee total')?.amount).toBe(23000);
  expect(ss[2].fees.find(f=>f.label==='Semester fee total')?.amount).toBe(63000);
  expect(ss[2].fees.find(f=>f.label==='Self-supporting charge')?.amount).toBe(40000);
  expect(ss[1].fees.find(f=>f.label==='Admission payment at seat allotment')?.basis).toContain('not additional');
  expect(ss[2].catalogueProgrammeNames).toHaveLength(2);
 });
 it('requires exact published profile and exact optional active relation provenance',()=>{
  const i=raw.institutions[0].identity;
  const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchAgricultureUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchAgricultureUgEvidence({...c,...patch})).toBeNull();
  for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
   const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
   expect(matchAgricultureUgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
   expect(matchAgricultureUgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
   expect(matchAgricultureUgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
  }
 });
 it('rejects snapshot tampering',()=>{
   const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
   expect(()=>validateAgricultureUgEvidence(changed)).toThrow('snapshot differs');
 });
});
