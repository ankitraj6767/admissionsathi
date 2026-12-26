import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/institution-contact-evidence-5.json';
import cohort from '../../../data/verified/official-institution-identities-5.json';
import { getFifthInstitutionContactEvidence, validateFifthInstitutionContactEvidence } from '@/lib/institution-contact-evidence-cohort5';
import { getInstitutionContactEvidence } from '@/lib/institution-contact-evidence';
const data=validateFifthInstitutionContactEvidence(manifest);
function profile(sourceId:string){
 const i=cohort.institutions.find(i=>i.sourceId===sourceId)!;
 return {_id:'reviewed-id',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,ownership:'Government',
     contact:{website:i.website,email:'editor@example.net',phone:'editor phone'},
     dataSourceNote:'Official institution identity ('+sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('fifth-cohort contact and official admission source references',()=>{
 it('15 distinct exact identities, 10 role contact profiles and 5 explicit source-only references',()=>{
   expect(data.rows).toHaveLength(15);
   expect(new Set(data.rows.map(r=>r.sourceId)).size).toBe(15);
   expect(data.rows.filter(r=>r.offices.some(o=>o.email||o.phone))).toHaveLength(10);
   expect(data.rows.filter(r=>r.offices.every(o=>!o.email&&!o.phone))).toHaveLength(5);
   for(const row of data.rows){
     const p=profile(row.sourceId);
     expect(getFifthInstitutionContactEvidence(p)).toEqual([row]);
     expect(getInstitutionContactEvidence(p)).toEqual([row]);
     expect(p.contact).toMatchObject({email:'editor@example.net',phone:'editor phone'});
   }
 });
 it('requires exact government provenance, geography, website, published and nondeleted record',()=>{
   const p=profile(data.rows[0]!.sourceId);
   for(const bad of [
     {...p,ownership:'Private'},{...p,ownership:undefined},{...p,name:'Another University'}, {...p,cityName:'Another City'},{...p,stateName:'Another State'},
     {...p,isDeleted:true},{...p,isDeleted:undefined},{...p,status:'draft'}, {...p,_id:''},
     {...p,dataSourceNote:'Unverified'}, {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Elsewhere:')},
     {...p,contact:{website:p.contact.website+'wrong'}},
     {...p,contact:{website:'https://iiserpune.ac.in.example.org'}},
   ])expect(getInstitutionContactEvidence(bad)).toEqual([]);

 });
 it('fails closed on arbitrary source path, email, phone, personal contact field or availability claim',()=>{
   for(const mutate of [
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{email:'person@iiserpune.ac.in'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{phone:'+911234567890'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{sourceUrl:'https://iiserpune.ac.in/unreviewed/'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{cycleLabel:'Admissions now open'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{contactPerson:'Any individual'});},
     (v:typeof manifest)=>{v.rows[1]=structuredClone(v.rows[0]!);},
   ]){const v=structuredClone(manifest);mutate(v);expect(()=>validateFifthInstitutionContactEvidence(v)).toThrow();}
 });
 it('preserves historical scope, explicitly authorised role mailbox alias and source-only channels',()=>{
   expect(data.rows.find(r=>r.sourceId==='issuer-iiser-mohali')!.offices[0]!.cycleLabel).toContain('historical');
   expect(data.rows.find(r=>r.sourceId==='issuer-university-agricultural-sciences-dharwad')!.offices[0]!.email).toBe('registrar@uasd.in');
   const r=data.rows.find(r=>r.sourceId==='issuer-rani-lakshmi-bai-central-agricultural-university')!.offices[0]!;
   expect(r.email).toBeUndefined();expect(r.phone).toBeUndefined();
   expect(r.label).toContain('source only');
 });
});
