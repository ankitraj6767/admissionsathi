import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/management-curriculum-programme-evidence-2026-29.json';
import parents1 from '../../../data/verified/programmes-1.json';
import parents3 from '../../../data/verified/programmes-3.json';
import {validateManagementCurriculumEvidence,matchManagementCurriculumEvidence,matchManagementCurriculumRelationEvidence} from '@/lib/management-curriculum-programme-evidence';
describe('official IIM programme admissions and curriculum evidence',()=>{
 it('pins eight exact programme titles, two scoped IPM schedules and six fee facts',()=>{
   const m=validateManagementCurriculumEvidence(raw);
   expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(8);
   expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(2);
   expect(m.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(6);
 });
 it('retains Indore current PGP/HRM policy distinction and historical IPM selection and fees',()=>{
   const g=raw.institutions[0];
   expect(g.programmes.map(p=>p.admissionCycle)).toEqual(['2027–29','2027–29','2026–31']);
   expect(g.programmes[2].route).toContain('65% test score and 35% PI');
   expect(g.schedules.map(s=>s.fees[0].amount)).toEqual([600000,900000]);
   expect(g.schedules.every(s=>s.cycle==='2026–31'&&s.note.includes('deductible')&&s.fees.every(f=>f.currency==='INR'))).toBe(true);
 });
 it('keeps distinct 2026–28 Bodh Gaya policy scope, healthcare eligibility, and Lucknow ABM requirements',()=>{
   const g=raw.institutions[1];
   expect(g.programmes.map(p=>p.reportedIntake)).toEqual([300,90,90]);
   expect(g.programmes.every(p=>p.admissionCycle==='2026–28')).toBe(true);
   expect(g.programmes[1].note).toContain('MBA-DBM');
   expect(g.programmes[2].eligibility).toContain('explicitly ineligible');
   expect(raw.institutions[2].programmes[1].eligibility).toContain('OR strong interest');
   expect(raw.institutions.slice(1).every(i=>i.schedules.length===0)).toBe(true);
 });
 it('matches exact published source identities and exact active relations without inferring active status',()=>{
  for(const g of raw.institutions){
    const i=g.identity;
    const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
    expect(matchManagementCurriculumEvidence(c)?.identity.sourceId).toBe(i.sourceId);
    for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchManagementCurriculumEvidence({...c,...patch})).toBeNull();
    for(const p of [...parents1.institutions,...parents3.institutions].find(x=>x.sourceId===i.sourceId)!.programmes){
      const r={_id:'relation',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
      expect(matchManagementCurriculumRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
      expect(matchManagementCurriculumRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
      expect(matchManagementCurriculumRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
    }
  }
 });
 it('fails closed on changed fee snapshot',()=>{
    const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
    expect(()=>validateManagementCurriculumEvidence(changed)).toThrow('snapshot differs');
 });
});
