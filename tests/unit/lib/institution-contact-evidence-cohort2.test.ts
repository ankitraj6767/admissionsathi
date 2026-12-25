import { describe, expect, it } from 'vitest';
import manifest from '../../../data/verified/institution-contact-evidence-2.json';
import c1 from '../../../data/verified/official-institution-identities-1.json';
import c2 from '../../../data/verified/official-institution-identities-2.json';
import { getRanklessInstitutionContactEvidence, validateRanklessInstitutionContactEvidence } from '@/lib/institution-contact-evidence-cohort2';
import { getInstitutionContactEvidence, institutionContactReviewedOn } from '@/lib/institution-contact-evidence';
const data=validateRanklessInstitutionContactEvidence(manifest);
function profile(sourceId:string){
 const i=[...c1.institutions,...c2.institutions].find(i=>i.sourceId===sourceId)!;
 return {_id:'reviewed-id',name:i.name,cityName:i.city,stateName:i.state,status:'published',isDeleted:false,
     contact:{website:i.website,email:'editor@example.net',phone:'editor phone'},
     dataSourceNote:'Official institution identity ('+sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('rank-neutral official institution admissions contacts',()=>{
 it('shows exactly 15 additional role contact rows; leaves admin data unchanged',()=>{
   expect(data.rows).toHaveLength(15);expect(institutionContactReviewedOn).toBe('2026-12-26');
   expect(data.rows.flatMap(r=>r.offices).filter(o=>o.email)).toHaveLength(14);
   expect(data.rows.flatMap(r=>r.offices).filter(o=>o.phone)).toHaveLength(7);
   for(const row of data.rows){
     const p=profile(row.sourceId);
     expect(getRanklessInstitutionContactEvidence(p)).toEqual([row]);
     expect(getInstitutionContactEvidence(p)).toEqual([row]);
     expect(p.contact).toMatchObject({email:'editor@example.net',phone:'editor phone'});
   }
 });
 it('requires exact government source marker, geography, website, published and nondeleted profile',()=>{
   const p=profile(data.rows[0]!.sourceId);
   for(const bad of [
     {...p,name:'Other'}, {...p,cityName:'Other'},{...p,stateName:'Other'},
     {...p,isDeleted:true},{...p,status:'draft'}, {...p,_id:''},
     {...p,dataSourceNote:'Unverified'}, {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Other:')},
     {...p,contact:{website:p.contact.website+'wrong'}},
     {...p,contact:{website:'https://evil.example.org'}},
   ])expect(getInstitutionContactEvidence(bad)).toEqual([]);
 });
 it('rejects unreviewed role or personal contact, source paths, unsupported cycle claim and duplicates',()=>{
   for(const mutate of [
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{email:'person@cuap.ac.in'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{phone:'+911234567890'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{sourceUrl:'https://evil.example.org'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{cycleLabel:'Admissions now open'});},
     (v:typeof manifest)=>{Object.assign(v.rows[0]!.offices[0]!,{contactPerson:'Any individual'});},
     (v:typeof manifest)=>{v.rows[1]=structuredClone(v.rows[0]!);},
   ]) {const v=structuredClone(manifest);mutate(v);expect(()=>validateRanklessInstitutionContactEvidence(v)).toThrow();}
 });
 it('distinguishes historical admission sources and programme or technical helpdesk scope',()=>{
   expect(data.rows.find(r=>r.sourceId==='issuer-central-university-odisha')!.offices[0]!.cycleLabel).toContain('historical');
   expect(data.rows.find(r=>r.sourceId==='issuer-iiitdm-kurnool')!.offices[0]!.cycleLabel).toContain('historical');
   expect(data.rows.find(r=>r.sourceId==='issuer-nagaland-university')!.offices[0]!.sourceNote).toContain('login');
   expect(data.rows.find(r=>r.sourceId==='issuer-north-eastern-hill-university')!.offices[0]!.phone).toBeUndefined();
 });
});
