import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/institution-contact-evidence-3.json';
import cohort from '../../../data/verified/official-institution-identities-3.json';
import { getThirdInstitutionContactEvidence, validateThirdInstitutionContactEvidence } from '@/lib/institution-contact-evidence-cohort3';
import { getInstitutionContactEvidence } from '@/lib/institution-contact-evidence';
const data=validateThirdInstitutionContactEvidence(manifest);
function profile(sourceId:string){
 const i=cohort.institutions.find(i=>i.sourceId===sourceId)!;
 return {_id:'reviewed-id',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,
     contact:{website:i.website,email:'editor@example.net',phone:'editor phone'},
     dataSourceNote:'Official institution identity ('+sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('third-cohort contact and official admission source references',()=>{
 it('15 distinct exact identities, 11 role contact profiles and 4 explicit source-only references',()=>{
   expect(data.rows).toHaveLength(15);
   expect(new Set(data.rows.map(r=>r.sourceId)).size).toBe(15);
   expect(data.rows.filter(r=>r.offices.some(o=>o.email||o.phone))).toHaveLength(11);
   expect(data.rows.filter(r=>r.offices.every(o=>!o.email&&!o.phone))).toHaveLength(4);
   for(const row of data.rows){
     const p=profile(row.sourceId);
     expect(getThirdInstitutionContactEvidence(p)).toEqual([row]);
     expect(getInstitutionContactEvidence(p)).toEqual([row]);
     expect(p.contact).toMatchObject({email:'editor@example.net',phone:'editor phone'});
   }
 });
 it('requires exact government provenance, geography, website, published and nondeleted record',()=>{
   const p=profile(data.rows[0]!.sourceId);
   for(const bad of [
     {...p,name:'Another University'}, {...p,cityName:'Another City'},{...p,stateName:'Another State'},
     {...p,isDeleted:true},{...p,isDeleted:undefined},{...p,status:'draft'}, {...p,_id:''},
     {...p,dataSourceNote:'Unverified'}, {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Elsewhere:')},
     {...p,contact:{website:p.contact.website+'wrong'}},
     {...p,contact:{website:'https://cujammu.ac.in.example.org'}},
   ])expect(getInstitutionContactEvidence(bad)).toEqual([]);
   expect(getInstitutionContactEvidence(profile('issuer-central-university-kashmir'))).toEqual([]);
 });
 it('fails closed on arbitrary source path, email, phone, personal contact field or availability claim',()=>{
   for(const mutate of [
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{email:'person@cujammu.ac.in'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{phone:'+911234567890'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{sourceUrl:'https://cujammu.ac.in/unreviewed/'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{cycleLabel:'Admissions now open'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{contactPerson:'Any individual'});},
     (v:typeof manifest)=>{v.rows[1]=structuredClone(v.rows[0]!);},
   ]){const v=structuredClone(manifest);mutate(v);expect(()=>validateThirdInstitutionContactEvidence(v)).toThrow();}
 });
 it('keeps historical cited cycles and scoped general contacts distinct from current application advice',()=>{
   expect(data.rows.find(r=>r.sourceId==='issuer-aiims-jammu')!.offices[0]!.cycleLabel).toContain('historical');
   expect(data.rows.find(r=>r.sourceId==='issuer-sindhu-central-university')!.offices[0]!.cycleLabel).toContain('historical');
   const general=data.rows.find(r=>r.sourceId==='issuer-baba-ghulam-shah-badshah-university')!.offices[0]!;
   expect(general.sourceNote).toContain('not a dedicated admissions office');
   expect(general.phone).toBe('01962241002');
   const vbu=data.rows.find(r=>r.sourceId==='issuer-vinoba-bhave-university')!.offices[0]!;
   expect(vbu.phone).toBeUndefined();expect(vbu.email).toBeUndefined();expect(vbu.label).toContain('source only');
 });
});
