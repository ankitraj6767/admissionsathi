import {describe,expect,it} from 'vitest';
import raw from '../../../data/verified/legal-ug-programme-evidence-2026-28.json';
import parents1 from '../../../data/verified/programmes-1.json';
import parents3 from '../../../data/verified/programmes-3.json';
import {validateLegalUgEvidence,matchLegalUgEvidence,matchLegalUgRelationEvidence} from '@/lib/legal-ug-programme-evidence';
describe('official law and DU undergraduate evidence',()=>{
 it('pins six exact titles, two counselling schedules, six facts and two non-numeric official fee references',()=>{
   const m=validateLegalUgEvidence(raw);
   expect(m.institutions.flatMap(g=>g.programmes)).toHaveLength(6);
   expect(m.institutions.flatMap(g=>g.schedules)).toHaveLength(2);
   expect(m.institutions.flatMap(g=>g.schedules.flatMap(s=>s.fees))).toHaveLength(6);
   expect(m.institutions.flatMap(g=>g.feeReferences)).toHaveLength(2);
 });
 it('preserves separate NLU eligibility, staged counselling fee scope, and revised LL.M credits',()=>{
   const g=raw.institutions[0];
   expect(g.programmes[0].eligibility).toContain('42% OBC');
   expect(g.programmes[1].eligibility).toContain('50%');
   expect(g.programmes[1].curriculum).toContain('35 credits');
   expect(g.schedules.every(s=>s.cycle==='2027–28'&&s.note.includes('not additional tuition'))).toBe(true);
   expect(g.schedules[0].fees.map(f=>f.amount)).toEqual([30000,20000,50000]);
   expect(g.schedules[1].fees[0].label).toContain('General/KM');
 });
 it('keeps DU 2026 regular category sum separate from vacancies and unprinted-currency fee amounts',()=>{
   expect(raw.institutions[1].programmes.map(p=>p.reportedIntake)).toEqual([79,40]);
   expect(raw.institutions[2].programmes.map(p=>p.reportedIntake)).toEqual([63,67]);
   expect(raw.institutions[1].programmes[1].eligibility).toContain('Computer Science/Informatics Practices');
   expect(raw.institutions[2].programmes[0].route).toContain('ITEP (NCET)');
   for(const g of raw.institutions.slice(1)){
     expect(g.schedules).toEqual([]);
     expect(g.feeReferences[0].note).toContain('currency unit');
   }
 });
 it('requires exact published source identity and exact active relation provenance',()=>{
  for(const g of raw.institutions){
    const i=g.identity;
    const c={_id:'id',slug:'college',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:i.exactSourceMarker};
    expect(matchLegalUgEvidence(c)?.identity.sourceId).toBe(i.sourceId);
    for(const patch of [{name:i.name+' Other'},{status:'draft'},{ownership:'Other'},{dataSourceNote:c.dataSourceNote+' Demo'},{dataSourceNote:c.dataSourceNote+'evil'},{contact:{website:'https://example.com/'}}])expect(matchLegalUgEvidence({...c,...patch})).toBeNull();
    for(const p of [...parents1.institutions,...parents3.institutions].find(x=>x.sourceId===i.sourceId)!.programmes){
      const r={_id:'relation',college:'id',collegeName:i.name,collegeSlug:'college',courseName:p.programmeName,status:'active',provenance:{sourceId:i.sourceId,programmeSourceUrl:p.programmeSourceUrl,admissionsUrl:p.admissionsUrl,retrievedOn:p.retrievedOn}};
      expect(matchLegalUgRelationEvidence(c,r)?.programmes.map(x=>x.catalogueProgrammeName)).toEqual([p.programmeName]);
      expect(matchLegalUgRelationEvidence(c,{...r,status:'inactive'})).toBeNull();
      expect(matchLegalUgRelationEvidence(c,{...r,provenance:{...r.provenance,admissionsUrl:'https://example.com/'}})).toBeNull();
    }
  }
 });
 it('rejects altered fee/source snapshot',()=>{
    const changed=structuredClone(raw);changed.institutions[0].schedules[0].fees[0].amount++;
    expect(()=>validateLegalUgEvidence(changed)).toThrow('snapshot differs');
 });
});
