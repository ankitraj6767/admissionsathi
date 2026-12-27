import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/iit-bombay-ug-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-1.json';
import {validateIitBombayUgEvidence,matchIitBombayUgEvidence,matchIitBombayUgRelationEvidence} from '@/lib/iit-bombay-ug-programme-evidence';
describe('IIT Bombay undergraduate official evidence',()=>{
 it('pins three titles, two Spring schedules, 16 facts',()=>{
  const m=validateIitBombayUgEvidence(raw);const g=m.institutions[0];
  expect(g.programmes).toHaveLength(3);expect(g.schedules).toHaveLength(2);expect(g.schedules.flatMap(s=>s.fees)).toHaveLength(16);
 });
 it('scopes historical and 2024-onward curriculum without dual-degree inference',()=>{
  const p=raw.institutions[0].programmes;
  expect(p[0].curriculum).toContain('266 credits');expect(p[0].note).toContain('Historical');
  expect(p[1].note).toContain('Historical 2023-batch');expect(p[2].curriculum).toContain('2024-onward');
  expect(p[2].curriculum).toContain('24 extra credits');
  expect(p.every(x=>x.route.includes('institute 102'))).toBe(true);
 });
 it('keeps academic and hosteller totals and components separate with explicit waiver',()=>{
  const s=raw.institutions[0].schedules;
  expect(s[0].fees.find(f=>f.label==='Published domestic academic fee total')?.amount).toBe(108150);
  expect(s[0].fees.find(f=>f.label==='Tuition SC/ST/PwD')?.amount).toBe(0);
  expect(s[0].fees.find(f=>f.label==='Examination and registration combined')?.amount).toBe(2400);
  expect(s[1].fees.map(f=>f.amount)).toEqual([4000,1800,9150,2750,14950,22500,37450]);
  expect(s[1].fees[3].basis).toContain('not additional');expect(s[1].fees[5].basis).toContain('not final food cost');
 });
 it('requires exact published profile and optional active relation provenance',()=>{
  const i=raw.institutions[0].identity;
  const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchIitBombayUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchIitBombayUgEvidence({...c,...patch})).toBeNull();
  for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
   const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
   expect(matchIitBombayUgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
   expect(matchIitBombayUgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
   expect(matchIitBombayUgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
  expect(()=>validateIitBombayUgEvidence(changed)).toThrow('snapshot differs');
 });
});
