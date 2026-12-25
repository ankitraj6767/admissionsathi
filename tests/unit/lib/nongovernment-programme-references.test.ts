import { describe, expect, it, vi } from 'vitest';
import manifest from '../../../data/verified/nongovernment-programme-references-1.json';
import { validateNongovernmentProgrammeReferences, matchReviewedNongovernmentProgrammeInstitution, type NongovernmentProgrammeReferenceInstitution } from '@/lib/nongovernment-programme-references';
import { programmeReferenceCandidate, resolveProgrammeReferences } from '@/lib/programme-reference-fallback';

const rows=validateNongovernmentProgrammeReferences(manifest);
function profile(r:NongovernmentProgrammeReferenceInstitution){
 return {_id:'reviewed-profile',name:r.institutionName,cityName:r.city,stateName:r.state,ownership:r.ownership,status:'published',isDeleted:false,
 contact:{website:r.officialWebsite},courses:[] as unknown[],
 dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};
}
describe('official private and deemed university programme references',()=>{
 it('20 source-only degree references at 14 exact ownership-aware institutional identities',async()=>{
   expect(rows).toHaveLength(14);expect(rows.flatMap(r=>r.programmes)).toHaveLength(20);
   expect(rows.filter(r=>r.ownership==='Private')).toHaveLength(12);expect(rows.filter(r=>r.ownership==='Deemed')).toHaveLength(2);
   const read=vi.fn(async()=>false);
   for(const row of rows){
     const p=profile(row);
     expect(matchReviewedNongovernmentProgrammeInstitution(p)).toEqual(row);
     expect(programmeReferenceCandidate(p,[])).toEqual(row);
     expect('rankingSource' in row).toBe(false);
     const references=await resolveProgrammeReferences(p,[],read);
     expect(references).toEqual(row.programmes);
     expect(references.every(x=>x.sourceScope&&x.evidenceNote&&!('courseId' in x)&&!('fee' in x))).toBe(true);
   }
   expect(read).toHaveBeenCalledTimes(14);
 });
 it('requires exact institution type, source marker, domain, campus and published status',async()=>{
   const p=profile(rows[0]!),read=vi.fn(async()=>false);
   for(const invalid of [{...p,ownership:'Government'},{...p,ownership:'Deemed'},{...p,ownership:undefined},
     {...p,name:'Wrong'},{...p,cityName:'Wrong'},{...p,stateName:'Wrong'},
     {...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},{...p,_id:''},
     {...p,contact:{website:'https://gnsu.ac.in.evil.example.org/'}},{...p,contact:{website:p.contact.website+'different'}},
     {...p,dataSourceNote:'NIRF ranking claim'},{...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Other:')},
   ])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
   expect(read).not.toHaveBeenCalled();
   const deemed=profile(rows.find(r=>r.ownership==='Deemed')!);
   expect(await resolveProgrammeReferences({...deemed,ownership:'Private'},[],read)).toEqual([]);
 });
 it('protects editor relations and never treats datastore uncertainty as absence',async()=>{
   const p=profile(rows[0]!),read=vi.fn(async()=>false);
   expect(programmeReferenceCandidate(p,[{status:'active'}])).toBeNull();
   expect(programmeReferenceCandidate({...p,courses:['editor-programme']},[])).toBeNull();
   expect(read).not.toHaveBeenCalled();
   for(const result of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>result)).toEqual([]);
   expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('DB unavailable');})).toEqual([]);
 });
 it('rejects modified type, unsupported monetary fields, unapproved domains, query and degree facts',()=>{
   for(const mutate of [
     (v:typeof manifest)=>{v.institutions[0]!.ownership='Deemed';},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.durationLabel='1 year';},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.sourceScope='Admissions open';},
     (v:typeof manifest)=>{Object.assign(v.institutions[0]!.programmes[0]!,{fee:100});},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.programmeSourceUrl='https://evil.example.org';},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.programmeSourceUrl+='?redirect=https://example.org';},
     (v:typeof manifest)=>{v.institutions[0]!.city='Other';},
     (v:typeof manifest)=>{v.institutions[1]=structuredClone(v.institutions[0]!);},
   ]){const v=structuredClone(manifest);mutate(v);expect(()=>validateNongovernmentProgrammeReferences(v)).toThrow();}
 });
 it('preserves exact historic duration, named campus, internship and programme award variants',()=>{
  const get=(id:string)=>rows.find(r=>r.sourceId===id)!;
  expect(get('issuer-private-gopal-narayan-singh-university').programmes[0]!.durationLabel).toContain('1-year internship');
  expect(get('issuer-private-sikkim-manipal-university').programmes[0]!.evidenceNote).toContain('not the separate Majitar');
  expect(get('issuer-private-azim-premji-university-bengaluru').programmes[0]!.sourceScope).toContain('July 2027');
  expect(get('issuer-private-krea-university').programmes.every(p=>p.durationLabel.includes('three-year degree exit'))).toBe(true);
  expect(get('issuer-deemed-koneru-lakshmaiah-education-foundation').programmes[0]!.sourceScope).toContain('historical');
  expect(get('issuer-private-university-science-technology-meghalaya').programmes[1]!.sourceScope).toContain('2023–24');
 });
});
