import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/iit-madras-ug-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-1.json';
import {validateIitMadrasUgEvidence,matchIitMadrasUgEvidence,matchIitMadrasUgRelationEvidence} from '@/lib/iit-madras-ug-programme-evidence';
describe('IIT Madras undergraduate official evidence',()=>{
 it('pins three titles, one continuing schedule and 13 facts',()=>{
  const m=validateIitMadrasUgEvidence(raw);const g=m.institutions[0];
  expect(g.programmes).toHaveLength(3);expect(g.schedules).toHaveLength(1);expect(g.schedules.flatMap(s=>s.fees)).toHaveLength(13);
 });
 it('preserves exact historical curriculum scope and inconsistent totals rather than reconciling',()=>{
  const p=raw.institutions[0].programmes;
  expect(p[0].curriculum).toContain('405 credits');expect(p[0].curriculum).toContain('406 programme credits');
  expect(p[1].note).toContain('404 credits');expect(p[1].note).toContain('405');
  expect(p[2].curriculum).toContain('401 credits');expect(p[2].curriculum).toContain('428 total');
  expect(p.every(x=>x.route.includes('institute 110'))).toBe(true);
 });
 it('preserves exact January–May 2027 existing student fee categories',()=>{
  const s=raw.institutions[0].schedules[0];
  expect(s.scope).toContain('admission batches 2024–2026');
  expect(s.fees.find(f=>f.label==='Tuition exemption')?.amount).toBe(0);
  expect(s.fees.find(f=>f.label==='Published domestic total, SC/ST/PwD')?.amount).toBe(13000);
  expect(s.fees.find(f=>f.label==='Published domestic total, GE/OBC/EWS income ₹1–5 lakh')?.amount).toBe(46333);
  expect(s.fees.find(f=>f.label==='Published foreign national total')?.amount).toBe(513000);
  expect(s.note).toContain('insurance premium is not listed as numeric');
 });
 it('requires exact published profile and optional active relation provenance',()=>{
  const i=raw.institutions[0].identity;
  const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
  expect(matchIitMadrasUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
  for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchIitMadrasUgEvidence({...c,...patch})).toBeNull();
  for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
   const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
   expect(matchIitMadrasUgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
   expect(matchIitMadrasUgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
   expect(matchIitMadrasUgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
  expect(()=>validateIitMadrasUgEvidence(changed)).toThrow('snapshot differs');
 });
});
