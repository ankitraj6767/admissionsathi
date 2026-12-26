import {describe,it,expect} from 'vitest';
import manifest from '../../../data/verified/rank-neutral-institution-scholarship-sources-3.json';
import fourth from '../../../data/verified/official-institution-identities-4.json';
import fifth from '../../../data/verified/official-institution-identities-5.json';
import { getRankNeutralInstitutionScholarshipSources,validateRankNeutralInstitutionScholarshipSourcesCohort3 } from '@/lib/rank-neutral-institution-scholarship-sources';
import { getInstitutionScholarshipSources } from '@/lib/institution-scholarship-sources';
function profile(r=manifest.rows[0]!){
 const i=[...fourth.institutions,...fifth.institutions].find(i=>i.sourceId===r.sourceId)!;
 return {_id:'reviewed',name:i.name,cityName:i.city,stateName:i.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:i.website},dataSourceNote:'Official institution identity ('+i.sourceId+'): '+i.governmentSource+'. Campus: '+i.locationSource+'. Rank and other metrics not verified.'};
}
describe('specialist institution scholarship and financial aid source references',()=>{
 it('matches 16 exact government profiles; does not create funding, award or eligibility records',()=>{
   const rows=validateRankNeutralInstitutionScholarshipSourcesCohort3(manifest).rows;
   expect(rows).toHaveLength(16);expect(new Set(rows.map(r=>r.sourceId)).size).toBe(16);
   for(const row of rows){expect(getRankNeutralInstitutionScholarshipSources(profile(row))).toEqual([row]);expect(getInstitutionScholarshipSources(profile(row))).toEqual([row]);expect(row).not.toHaveProperty('amount');expect(row).not.toHaveProperty('eligibility');expect(row).not.toHaveProperty('deadline');}
 });
 it('rejects unsupported published identity, ownership or URL and preserves editor data',()=>{
   const p=profile();for(const bad of [{...p,ownership:'Private'},{...p,ownership:undefined},{...p,status:'draft'},{...p,isDeleted:true},{...p,_id:''},{...p,cityName:'Other'},{...p,contact:{website:p.contact.website+'other'}},{...p,dataSourceNote:p.dataSourceNote+' changed'}])expect(getInstitutionScholarshipSources(bad)).toEqual([]);
   const editor={...p,scholarshipsHtml:'Editor policy'},before=structuredClone(editor);expect(getInstitutionScholarshipSources(editor)).toHaveLength(1);expect(editor).toEqual(before);
 });
 it('labels historical aid, external referrals and enquiry routes separately',()=>{
   const row=(id:string)=>manifest.rows.find(r=>r.sourceId===id)!;
   expect(row('issuer-maulana-azad-national-urdu-university').cycleLabel).toContain('Historical');
   expect(row('issuer-iiser-pune').reviewNote).toContain('past assistance');
   expect(row('issuer-iiser-berhampur').reviewNote).toContain('not proof');
   expect(row('issuer-mahatma-phule-krishi-vidyapeeth').reviewNote).toContain('not university award records');
 });
 it('pins exact source snapshots and rejects altered programme claims or money fields',()=>{
   for(const change of [{sourceUrl:'https://fake.example/'},{reviewNote:'Guaranteed award'},{amount:100},{deadline:'2027-01-01'}]){const d=structuredClone(manifest);Object.assign(d.rows[0]!,change);expect(()=>validateRankNeutralInstitutionScholarshipSourcesCohort3(d)).toThrow();}
 });
});
