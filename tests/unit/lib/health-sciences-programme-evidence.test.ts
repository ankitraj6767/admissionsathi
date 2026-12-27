import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/health-sciences-programme-evidence-2026-27.json';
import parents1 from '../../../data/verified/programmes-1.json';
import parents3 from '../../../data/verified/programmes-3.json';
import {validateHealthSciencesEvidence,matchHealthSciencesEvidence,matchHealthSciencesRelationEvidence} from '@/lib/health-sciences-programme-evidence';
describe('official dental, pharmacy and medical programme evidence',()=>{
 it('pins 14 source references mapped to six titles, eight fee schedules and 48 scoped facts',()=>{
   const m=validateHealthSciencesEvidence(raw);
   expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(14);
   expect(m.institutions.reduce((n,g)=>n+new Set(g.programmes.map(p=>p.catalogueProgrammeName)).size,0)).toBe(6);
   expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(8);
   expect(m.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(48);
 });
 it('retains published MDS specialty intake, distinct quotas and accurate mixed currencies',()=>{
   const g=raw.institutions[0];
   const mds=g.programmes.filter(p=>p.catalogueProgrammeName==='MDS');
   expect(mds).toHaveLength(9);
   expect(mds.reduce((n,p)=>n+(p.reportedIntake||0),0)).toBe(23);
   expect(g.programmes[0].reportedIntake).toBe(125);
   expect(g.schedules[2].fees.map(f=>[f.amount,f.currency])).toEqual([[22000,'USD'],[259390,'INR']]);
   expect(g.schedules[6].fees.map(f=>[f.amount,f.currency])).toEqual([[44000,'USD'],[324225,'INR']]);
   expect(g.schedules[0].fees[1].basis).toContain('recurrence not separately printed');
 });
 it('labels archived institution curricula and does not publish new fee assertions',()=>{
   const n=raw.institutions[1],a=raw.institutions[2];
   expect(n.programmes.every(p=>p.admissionCycle.includes('not cycle-specific')&&p.curriculum?.includes('2020'))).toBe(true);
   expect(n.schedules).toEqual([]);
   expect(a.programmes[0].curriculum).toContain('2005');
   expect(a.programmes[1].admissionCycle).toBe('2025');
   expect(a.programmes[1].curriculum).toContain('2009');
   expect(a.schedules).toEqual([]);
 });
 it('gates exact published profiles and matching active relation, no inferred specialty relations',()=>{
  for(const g of raw.institutions){
    const i=g.identity;
    const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
    expect(matchHealthSciencesEvidence(c)?.identity.sourceId).toBe(i.sourceId);
    for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchHealthSciencesEvidence({...c,...patch})).toBeNull();
    for(const p of [...parents1.institutions,...parents3.institutions].find(x=>x.sourceId===i.sourceId)!.programmes){
      const r={_id:'relation',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
      expect(matchHealthSciencesRelationEvidence(c,r)?.programmes.every(x=>x.catalogueProgrammeName===p.programmeName)).toBe(true);
      expect(matchHealthSciencesRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
      expect(matchHealthSciencesRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
    }
  }
 });
 it('rejects changed fee snapshot',()=>{
    const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
    expect(()=>validateHealthSciencesEvidence(changed)).toThrow('snapshot differs');
 });
});
