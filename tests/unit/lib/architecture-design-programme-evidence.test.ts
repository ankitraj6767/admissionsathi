import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/architecture-design-programme-evidence-2026-27.json';
import parents2 from '../../../data/verified/programmes-2.json';
import parents3 from '../../../data/verified/programmes-3.json';
import {validateArchitectureDesignEvidence,matchArchitectureDesignEvidence,matchArchitectureDesignRelationEvidence} from '@/lib/architecture-design-programme-evidence';
describe('reviewed architecture, planning and design programme evidence',()=>{
 it('pins six reviewed titles, nine category and year scoped schedules and 25 facts',()=>{
   const m=validateArchitectureDesignEvidence(raw);
   expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(6);
   expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(9);
   expect(m.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(25);
 });
 it('keeps B.Arch and B.Plan distinct and compound/annual/reporting charges separate',()=>{
   const d=raw.institutions[0];
   expect(d.programmes[0].route).toContain('Paper IIA');
   expect(d.programmes[1].route).toContain('Paper IIB');
   expect(d.schedules[0].fees.map(f=>f.amount)).toEqual([74000,54000]);
   expect(d.schedules[0].note).toContain('not tuition alone');
   const v=raw.institutions[1];
   expect(v.schedules[0].fees[0].amount).toBe(95000);
   expect(v.schedules[2].fees.map(f=>f.amount)).toEqual([45000,38000]);
   expect(v.schedules[2].note).toContain('not new charges');
   expect(v.schedules[3].fees[0].amount).toBe(20000);
 });
 it('keeps CET admission contributions distinct from tuition and current UCEED cycle separate from enrolled-batch fee',()=>{
   const c=raw.institutions[2];
   expect(c.programmes[0].route).toContain('NATA 2025 or 2026');
   expect(c.schedules[0].fees.map(f=>f.amount)).toEqual([18500,1500]);
   expect(c.schedules.every(s=>s.fees.every(f=>!f.label.toLowerCase().includes('tuition')))).toBe(true);
   const i=raw.institutions[3];
   expect(i.programmes[0].admissionCycle).toBe('2027–28');
   expect(i.programmes[0].eligibility).toContain('1 Oct 2002');
   expect(i.schedules[0].scope).toContain('already-enrolled July 2026 batch');
   expect(i.schedules[0].note).toContain('not a B.Des-specific new admission quote');
 });
 it('requires exact published profile and exact active relation for supported subset only',()=>{
  for(const g of raw.institutions){
    const i=g.identity;
    const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
    expect(matchArchitectureDesignEvidence(c)?.identity.sourceId).toBe(i.sourceId);
    for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchArchitectureDesignEvidence({...c,...patch})).toBeNull();
    for(const p of [...parents2.institutions,...parents3.institutions].find(x=>x.sourceId===i.sourceId)!.programmes){
      const r={_id:'relation',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
      const evidence=matchArchitectureDesignRelationEvidence(c,r);
      if(g.programmes.some(x=>x.catalogueProgrammeName===p.programmeName))expect(evidence?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
      else expect(evidence).toBeNull();
      expect(matchArchitectureDesignRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
      expect(matchArchitectureDesignRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
    }
  }
 });
 it('rejects changed snapshot value',()=>{
    const altered=structuredClone(raw);altered.institutions[0].schedules[0].fees[0].amount++;
    expect(()=>validateArchitectureDesignEvidence(altered)).toThrow('snapshot differs');
 });
});
