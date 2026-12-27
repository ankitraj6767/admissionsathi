import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/iit-kanpur-ug-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-1.json';
import {validateIitKanpurUgEvidence,matchIitKanpurUgEvidence,matchIitKanpurUgRelationEvidence} from '@/lib/iit-kanpur-ug-programme-evidence';
describe('official IIT Kanpur UG evidence',()=>{
 it('pins three titles, one schedule and 12 facts',()=>{
  const m=validateIitKanpurUgEvidence(raw);const g=m.institutions[0];
  expect(g.programmes).toHaveLength(3);expect(g.schedules).toHaveLength(1);expect(g.schedules.flatMap(s=>s.fees)).toHaveLength(12);
 });
 it('scopes curriculum and historical seat evidence',()=>{
  const p=raw.institutions[0].programmes;
  expect(p[0].note).toContain('does not date');
  expect(p[1].curriculum).toContain('410–414');
  expect(p[2].curriculum).toContain('397–403');
  expect(p[2].reportedIntake).toBe(45);
  expect(p[2].note).toContain('36 and female-only 9 supernumerary');
  expect(p.every(x=>x.eligibility.includes('75% aggregate (65% SC/ST/PwD)'))).toBe(true);
 });
 it('limits new fee to BS and distinguishes explicit waiver from zero total',()=>{
  const s=raw.institutions[0].schedules[0];
  expect(s.catalogueProgrammeNames).toEqual(['B.S. in Physics']);
  expect(s.fees.find(f=>f.label==='Tuition SC/ST/PwD and MEB')?.amount).toBe(0);
  expect(s.fees.find(f=>f.label==='Final payable SC/ST/PwD/MEB')?.amount).toBe(58415);
  expect(s.fees.find(f=>f.label==='Final payable General/OBC')?.amount).toBe(158415);
  expect(s.fees.find(f=>f.label==='Final payable SC/ST with income below ₹6 lakh')?.amount).toBe(55915);
 });
 it('requires exact published profile and optional active relation provenance',()=>{
  const i=raw.institutions[0].identity;
  const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchIitKanpurUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchIitKanpurUgEvidence({...c,...patch})).toBeNull();
  for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
   const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
   expect(matchIitKanpurUgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
   expect(matchIitKanpurUgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
   expect(matchIitKanpurUgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
  expect(()=>validateIitKanpurUgEvidence(changed)).toThrow('snapshot differs');
 });
});
