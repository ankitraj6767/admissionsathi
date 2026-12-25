import {describe,expect,it,vi} from 'vitest';
import manifest from '../../../data/verified/rank-neutral-programme-references-3.json';
import old from '../../../data/verified/rank-neutral-programme-references-1.json';
import old2 from '../../../data/verified/rank-neutral-programme-references-2.json';
import {validateRankNeutralProgrammeReferencesCohort3,matchReviewedRankNeutralProgrammeInstitutionCohort3} from '@/lib/rank-neutral-programme-references-cohort3';
import {matchReviewedRankNeutralProgrammeInstitution,type RankNeutralProgrammeReferenceInstitution} from '@/lib/rank-neutral-programme-references';
import {programmeReferenceCandidate,resolveProgrammeReferences} from '@/lib/programme-reference-fallback';
const rows=validateRankNeutralProgrammeReferencesCohort3(manifest);
function profile(r:RankNeutralProgrammeReferenceInstitution){
 return {_id:'profile',name:r.institutionName,cityName:r.city,stateName:r.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:r.officialWebsite},courses:[] as unknown[],dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};
}
describe('rank-neutral health and education programme source references',()=>{
 it('adds 16 distinct programme references for 9 new government identities',async()=>{
  expect(rows).toHaveLength(9);expect(rows.flatMap(r=>r.programmes)).toHaveLength(16);
  expect(new Set([...old.institutions,...old2.institutions,...rows].map(r=>r.sourceId)).size).toBe(28);
  for(const r of rows){
   expect(matchReviewedRankNeutralProgrammeInstitutionCohort3(profile(r))).toEqual(r);
   expect(matchReviewedRankNeutralProgrammeInstitution(profile(r))).toEqual(r);
   expect(await resolveProgrammeReferences(profile(r),[],async()=>false)).toEqual(r.programmes);
   expect(r).not.toHaveProperty('rankingSource');
   for(const p of r.programmes)for(const key of ['courseId','fee','seats','eligibility','approval','admissionOpen'])expect(p).not.toHaveProperty(key);
  }
 });
 it('preserves unknown duration, historical cycle and explicit campus scope',()=>{
  const deoghar=rows.find(r=>r.sourceId==='issuer-aiims-deoghar')!;
  expect(deoghar.city).toBe('Devipur');
  expect(deoghar.programmes.every(p=>p.durationLabel.startsWith('Duration not stated'))).toBe(true);
  const neig=rows.find(r=>r.sourceId==='issuer-neigrihms-shillong')!;
  expect(neig.programmes[0]!.evidenceNote).toContain('older admission criteria');
  const hnb=rows.find(r=>r.sourceId==='issuer-hnb-garhwal-university')!;
  expect(hnb.programmes.every(p=>p.sourceScope?.includes('Chauras'))).toBe(true);
  expect(rows.find(r=>r.sourceId==='issuer-rajiv-gandhi-university-arunachal')!.programmes[0]!.sourceScope).toContain('historical');
 });
 it('rejects source/campus tampering or added promotional claims',()=>{
  const changes=[(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeSourceUrl='https://evil.example/';},(d:typeof manifest)=>{d.institutions[0]!.city='Other';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.durationLabel='1 year';},(d:typeof manifest)=>{Object.assign(d.institutions[0]!.programmes[0]!,{admissionOpen:true});},(d:typeof manifest)=>{d.institutions[1]=structuredClone(d.institutions[0]!);}];
  for(const change of changes){const altered=structuredClone(manifest);change(altered);expect(()=>validateRankNeutralProgrammeReferencesCohort3(altered)).toThrow();}
 });
 it('requires exact published government identity, zero stored relations and successful read',async()=>{
  const p=profile(rows[0]!),read=vi.fn(async()=>false);
  for(const invalid of [{...p,ownership:'Private'},{...p,ownership:undefined},{...p,status:'draft'},{...p,isDeleted:true},{...p,cityName:'Other campus'},{...p,contact:{website:'https://evil.example'}},{...p,dataSourceNote:p.dataSourceNote+' edited'}])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
  expect(programmeReferenceCandidate(p,[{status:'active'}])).toBeNull();
  expect(programmeReferenceCandidate({...p,courses:['editor course']},[])).toBeNull();
  expect(read).not.toHaveBeenCalled();
  for(const result of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>result)).toEqual([]);
  expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('Unavailable')})).toEqual([]);
 });
});
