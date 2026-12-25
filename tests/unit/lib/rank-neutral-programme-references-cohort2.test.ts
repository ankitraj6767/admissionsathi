import { describe, expect, it, vi } from 'vitest';
import manifest from '../../../data/verified/rank-neutral-programme-references-2.json';
import previous from '../../../data/verified/rank-neutral-programme-references-1.json';
import { validateRankNeutralProgrammeReferencesCohort2, matchReviewedRankNeutralProgrammeInstitutionCohort2 } from '@/lib/rank-neutral-programme-references-cohort2';
import { validateRankNeutralProgrammeReferences, matchReviewedRankNeutralProgrammeInstitution, type RankNeutralProgrammeReferenceInstitution } from '@/lib/rank-neutral-programme-references';
import { programmeReferenceCandidate, resolveProgrammeReferences } from '@/lib/programme-reference-fallback';

const rows=validateRankNeutralProgrammeReferencesCohort2(manifest);
function profile(r:RankNeutralProgrammeReferenceInstitution){
 return {_id:'reviewed-profile',name:r.institutionName,cityName:r.city,stateName:r.state,status:'published',isDeleted:false,
 contact:{website:r.officialWebsite},courses:[] as unknown[],
 dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};
}
describe('third rank-neutral institution academic programme references',()=>{
 it('adds 18 source-only references at 11 exact institutions while preserving all 18 previous rows',async()=>{
   expect(rows).toHaveLength(11);expect(rows.flatMap(r=>r.programmes)).toHaveLength(18);
   const old=validateRankNeutralProgrammeReferences(previous);
   expect(old.flatMap(r=>r.programmes)).toHaveLength(18);
   expect(new Set([...rows,...old].map(r=>r.sourceId)).size).toBe(19);
   const read=vi.fn(async()=>false);
   for(const row of rows){
     const p=profile(row);
     expect(matchReviewedRankNeutralProgrammeInstitutionCohort2(p)).toEqual(row);
     expect(matchReviewedRankNeutralProgrammeInstitution(p)).toEqual(row);
     expect('rankingSource' in row).toBe(false);
     const references=await resolveProgrammeReferences(p,[],read);
     expect(references).toEqual(row.programmes);
     expect(references.every(x=>x.sourceScope&&x.evidenceNote&&!('courseId' in x)&&!('fee' in x))).toBe(true);
   }
   expect(read).toHaveBeenCalledTimes(11);
   for(const row of old)expect(matchReviewedRankNeutralProgrammeInstitution(profile(row))).toEqual(row);
 });
 it('rejects malformed identity, changed campus, unpublished profiles and misleading provenance',async()=>{
   const p=profile(rows[0]!),read=vi.fn(async()=>false);
   for(const invalid of [{...p,name:'Wrong'},{...p,cityName:'Wrong'},{...p,stateName:'Wrong'},
     {...p,status:'draft'},{...p,isDeleted:true},{...p,isDeleted:undefined},{...p,_id:''},
     {...p,contact:{website:'https://evil.example.org'}},
     {...p,contact:{website:p.contact.website+'different'}},
     {...p,dataSourceNote:'NIRF ranking claim'},
     {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Other:')},
   ])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
   expect(read).not.toHaveBeenCalled();
 });
 it('protects editor relations and avoids DB uncertainty fallback',async()=>{
   const p=profile(rows[0]!),read=vi.fn(async()=>false);
   expect(programmeReferenceCandidate(p,[{status:'active'}])).toBeNull();
   expect(programmeReferenceCandidate({...p,courses:['editor-programme']},[])).toBeNull();
   expect(read).not.toHaveBeenCalled();
   for(const result of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>result)).toEqual([]);
   expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('DB unavailable');})).toEqual([]);
 });
 it('rejects altered facts and queries, unapproved fields, location and duplicate rows',()=>{
   for(const mutate of [
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.durationLabel='1 year';},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.sourceScope='Admissions open';},
     (v:typeof manifest)=>{Object.assign(v.institutions[0]!.programmes[0]!,{fee:100});},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.programmeSourceUrl='https://evil.example.org';},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.programmeSourceUrl+='?redirect=https://example.org';},
     (v:typeof manifest)=>{v.institutions[0]!.city='Other';},
     (v:typeof manifest)=>{v.institutions[1]=structuredClone(v.institutions[0]!);},
   ]){const v=structuredClone(manifest);mutate(v);expect(()=>validateRankNeutralProgrammeReferencesCohort2(v)).toThrow();}
 });
 it('distinguishes constituent campuses, historical programme structure, Khaltsi transit campus and internship',()=>{
   const patna=rows.find(r=>r.sourceId==='issuer-patna-university')!;
   expect(patna.programmes[0]!.evidenceNote).toContain('B.N. College, Patna');
   expect(patna.programmes[1]!.evidenceNote).toContain('Magadh Mahila College, Patna');
   expect(patna.programmes.every(p=>p.sourceScope?.includes('2026–30')&&p.durationLabel==='4 years')).toBe(true);
   expect(rows.find(r=>r.sourceId==='issuer-sindhu-central-university')!.programmes[0]!.evidenceNote).toContain('operating Khaltsi transit campus');
   expect(rows.find(r=>r.sourceId==='issuer-aiims-jammu')!.programmes[0]!.durationLabel).toContain('1-year compulsory rotatory internship');
   expect(rows.find(r=>r.sourceId==='issuer-central-university-jammu')!.programmes.every(p=>p.durationLabel.includes('2024 programme framework'))).toBe(true);
   expect(rows.find(r=>r.sourceId==='issuer-mahatma-gandhi-central-university')!.programmes[0]!.sourceScope).toContain('historical');
 });
});
