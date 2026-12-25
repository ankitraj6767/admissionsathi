import { describe,expect,it } from 'vitest';
import manifest from '../../../data/verified/nongovernment-institution-contact-evidence-1.json';
import cohort from '../../../data/verified/official-nongovernment-institution-identities-1.json';
import { getNongovernmentInstitutionContactEvidence,validateNongovernmentInstitutionContactEvidence } from '@/lib/nongovernment-institution-contact-evidence';
import { getInstitutionContactEvidence } from '@/lib/institution-contact-evidence';
const data=validateNongovernmentInstitutionContactEvidence(manifest);
function profile(sourceId:string){
 const i=cohort.institutions.find(i=>i.sourceId===sourceId)!;
 return {_id:'reviewed-id',name:i.name,cityName:i.city,stateName:i.state,ownership:i.ownership,status:'published',isDeleted:false,
  contact:{website:i.website,email:'editor@example.net',phone:'editor phone'},
  dataSourceNote:'Official institution identity ('+sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('private/deemed issuer admissions contacts and source routes',()=>{
 it('matches all 19 exact institutional identities, 16 direct official role channels and 3 source-only routes',()=>{
   expect(data.rows).toHaveLength(19);
   expect(data.rows.filter(r=>r.ownership==='Private')).toHaveLength(17);expect(data.rows.filter(r=>r.ownership==='Deemed')).toHaveLength(2);
   expect(data.rows.filter(r=>r.offices.some(o=>o.email||o.phone))).toHaveLength(16);
   expect(data.rows.filter(r=>r.offices.every(o=>!o.email&&!o.phone))).toHaveLength(3);
   for(const row of data.rows){
     const p=profile(row.sourceId);
     expect(getNongovernmentInstitutionContactEvidence(p)).toEqual([row]);
     expect(getInstitutionContactEvidence(p)).toEqual([row]);
     expect(p.contact).toMatchObject({email:'editor@example.net',phone:'editor phone'});
   }
 });
 it('requires ownership, exact full marker, geography/domain, publication and nondeleted record',()=>{
   const p=profile(data.rows[0]!.sourceId);
   for(const bad of [
     {...p,ownership:'Government'},{...p,ownership:'Deemed'},{...p,ownership:undefined},
     {...p,name:'Another University'}, {...p,cityName:'Another City'},{...p,stateName:'Another State'},
     {...p,isDeleted:true},{...p,isDeleted:undefined},{...p,status:'draft'}, {...p,_id:''},
     {...p,dataSourceNote:'Unverified'}, {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Elsewhere:')},
     {...p,contact:{website:p.contact.website+'wrong'}}, {...p,contact:{website:'https://krea.edu.in.evil.example.org'}},
   ])expect(getInstitutionContactEvidence(bad)).toEqual([]);
   const d=profile('issuer-deemed-vignan-foundation-science-technology-research');
   expect(getInstitutionContactEvidence({...d,ownership:'Private'})).toEqual([]);
 });
 it('fails closed on unreviewed role, phone, type, source path or personal fields',()=>{
   for(const mutate of [
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{email:'person@krea.edu.in'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{phone:'+911234567890'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{sourceUrl:'https://krea.edu.in/unreviewed/'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{cycleLabel:'Applications now open'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{contactPerson:'Any individual'});},
     (v:typeof manifest)=>{v.rows[0]!.ownership='Deemed';},
     (v:typeof manifest)=>{v.rows[1]=structuredClone(v.rows[0]!);},
   ]){const v=structuredClone(manifest);mutate(v);expect(()=>validateNongovernmentInstitutionContactEvidence(v)).toThrow();}
 });
 it('allows only documented exact alternate email and preserves source/campus and historical scope',()=>{
   const get=(id:string)=>data.rows.find(r=>r.sourceId===id)!.offices[0]!;
   const apu=get('issuer-private-azim-premji-university-bengaluru');
   expect(apu.email).toBe('admissions@apu.edu.in');
   expect(apu.sourceUrl).toContain('/bengaluru');
   expect(get('issuer-private-sikkim-manipal-university').sourceNote).toContain('not the separate Majitar');
   expect(get('issuer-deemed-koneru-lakshmaiah-education-foundation').cycleLabel).toContain('historical');
   expect(get('issuer-private-sarala-birla-university').cycleLabel).toContain('archived');
   expect(get('issuer-private-nirma-university').sourceNote).toContain('not an institution-wide contact');
   expect(get('issuer-private-st-joseph-university-nagaland').label).toContain('source only');
 });
});
