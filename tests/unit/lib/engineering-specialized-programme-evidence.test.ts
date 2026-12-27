import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/engineering-specialized-programme-evidence-2026-27.json';
import parents from '../../../data/verified/programmes-3.json';
import {validateEngineeringSpecializedEvidence,matchEngineeringSpecializedEvidence,matchEngineeringSpecializedRelationEvidence} from '@/lib/engineering-specialized-programme-evidence';
describe('official IITH and CET technical programme detail',()=>{
 it('pins four exact mappings, no numeric fee and one source reference',()=>{
  const m=validateEngineeringSpecializedEvidence(raw);expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(4);
  expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(0);expect(m.institutions.flatMap(g=>g.feeReferences)).toHaveLength(1);
 });
 it('scopes curricula and source-only intake',()=>{
  expect(raw.institutions[0].programmes[0].curriculum).toContain('128 credits');
  expect(raw.institutions[0].programmes[1].curriculum).toContain('127 credits');
  expect(raw.institutions[1].programmes[1].curriculum).toContain('170 credits');
  expect(raw.institutions[1].programmes[0].curriculum).toContain('teaching-resource context only');
  expect(raw.institutions[1].programmes.map(p=>p.reportedIntake)).toEqual([120,60]);
  expect(raw.institutions[1].programmes[0].eligibility).toContain('≥45%');
 });
 it('does not repeat or guess a fee from the ambiguous spot notice',()=>{
  expect(raw.institutions[0].schedules).toEqual([]);expect(raw.institutions[1].schedules).toEqual([]);
  expect(raw.institutions[1].feeReferences[0].note).toContain('not unambiguously tied');
 });
 it('requires exact published profile and exact optional mapped relation provenance; excludes already-covered design and architecture',()=>{
  for(const g of raw.institutions){
   const i=g.identity;const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
   expect(matchEngineeringSpecializedEvidence(c)?.identity.sourceId).toBe(i.sourceId);
   for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchEngineeringSpecializedEvidence({...c,...patch})).toBeNull();
   for(const p of parents.institutions.find(x=>x.sourceId===i.sourceId)!.programmes){
    const r={_id:'rel',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
    if(g.programmes.some(x=>x.catalogueProgrammeName===p.programmeName)){
     expect(matchEngineeringSpecializedRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
    }else expect(matchEngineeringSpecializedRelationEvidence(c,r)).toBeNull();
    expect(matchEngineeringSpecializedRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
    expect(matchEngineeringSpecializedRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
   }
  }
 });
 it('rejects snapshot tampering',()=>{
  const changed=structuredClone(raw);changed.institutions[0].programmes[0].curriculum+=' changed.';
  expect(()=>validateEngineeringSpecializedEvidence(changed)).toThrow('snapshot differs');
 });
});
