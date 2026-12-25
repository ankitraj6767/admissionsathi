import { describe, expect, it, vi } from 'vitest';
import manifest from '../../../data/verified/rank-neutral-programme-references-1.json';
import { validateRankNeutralProgrammeReferences, matchReviewedRankNeutralProgrammeInstitution, type RankNeutralProgrammeReferenceInstitution } from '@/lib/rank-neutral-programme-references';
import { programmeReferenceCandidate, resolveProgrammeReferences } from '@/lib/programme-reference-fallback';

const rows=validateRankNeutralProgrammeReferences(manifest);
function profile(r:RankNeutralProgrammeReferenceInstitution){
 return {_id:'reviewed-profile',name:r.institutionName,cityName:r.city,stateName:r.state,status:'published',isDeleted:false,
 contact:{website:r.officialWebsite},courses:[] as unknown[],
 dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};
}
describe('rank-neutral official academic programme references',()=>{
 it('matches eight exact government-listed institutions and 18 programme references, only explicit zero stored relations',async()=>{
   expect(rows).toHaveLength(8);expect(rows.flatMap(r=>r.programmes)).toHaveLength(18);
   const read=vi.fn(async()=>false);
   for(const row of rows){
     const p=profile(row);
     expect(matchReviewedRankNeutralProgrammeInstitution(p)).toEqual(row);
     expect('rankingSource' in row).toBe(false);
     const references=await resolveProgrammeReferences(p,[],read);
     expect(references).toEqual(row.programmes);
     expect(references.every(x=>x.sourceScope&&x.evidenceNote)).toBe(true);
   }
   expect(read).toHaveBeenCalledTimes(8);
 });
 it('requires exact institution, website, provenance and published/nondeleted state',async()=>{
   const p=profile(rows[0]!),read=vi.fn(async()=>false);
   for(const invalid of [{...p,name:'Wrong'},{...p,cityName:'Wrong'},{...p,stateName:'Wrong'},
     {...p,status:'draft'},{...p,isDeleted:true},{...p,_id:''},
     {...p,contact:{website:'https://evil.example.org'}},
     {...p,contact:{website:p.contact.website+'different'}},
     {...p,dataSourceNote:'NIRF ranking claim'},
     {...p,dataSourceNote:p.dataSourceNote.replace('Campus:','Other:')},
   ])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
   expect(read).not.toHaveBeenCalled();
 });
 it('never overwrites editor relationships; read uncertainty and archived-only stored relations suppress fallback',async()=>{
   const p=profile(rows[0]!),read=vi.fn(async()=>false);
   expect(programmeReferenceCandidate(p,[{status:'active'}])).toBeNull();
   expect(programmeReferenceCandidate({...p,courses:['editor-programme']},[])).toBeNull();
   expect(read).not.toHaveBeenCalled();
   for(const result of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>result)).toEqual([]);
   expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('DB unavailable');})).toEqual([]);
 });
 it('rejects changed facts, unsupported fields, alternate locations and duplicate sources',()=>{
   for(const mutate of [
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.durationLabel='1 year';},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.sourceScope='Admissions open';},
     (v:typeof manifest)=>{Object.assign(v.institutions[0]!.programmes[0]!,{fee:100});},
     (v:typeof manifest)=>{v.institutions[0]!.programmes[0]!.programmeSourceUrl='https://evil.example.org';},
     (v:typeof manifest)=>{v.institutions[0]!.city='Other';},
     (v:typeof manifest)=>{v.institutions[1]=structuredClone(v.institutions[0]!);},
   ]){const v=structuredClone(manifest);mutate(v);expect(()=>validateRankNeutralProgrammeReferences(v)).toThrow();}
 });
 it('shows separate current cohort and historical framework, regional campus and modular degree duration notes',()=>{
   const nagaland=rows.find(r=>r.sourceId==='issuer-nagaland-university')!;
   expect(nagaland.programmes.every(p=>p.evidenceNote?.includes('Meriema, Kohima'))).toBe(true);
   const cuo=rows.find(r=>r.sourceId==='issuer-central-university-odisha')!;
   expect(cuo.programmes.every(p=>p.sourceScope?.includes('historical'))).toBe(true);
   const ner=rows.find(r=>r.sourceId==='issuer-nerist')!;
   expect(ner.programmes.find(p=>p.programmeName.includes('Agricultural'))?.durationLabel).toContain('3-year lateral route');
   expect(rows.find(r=>r.sourceId==='issuer-tripura-university')!.programmes.find(p=>p.programmeName.includes('Rural'))?.sourceScope).toContain('2025–26');
 });
});
