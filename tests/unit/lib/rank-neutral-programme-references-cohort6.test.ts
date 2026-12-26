import {describe,expect,it,vi} from 'vitest';
import manifest from '../../../data/verified/rank-neutral-programme-references-6.json';
import first from '../../../data/verified/rank-neutral-programme-references-1.json';
import second from '../../../data/verified/rank-neutral-programme-references-2.json';
import third from '../../../data/verified/rank-neutral-programme-references-3.json';
import fourth from '../../../data/verified/rank-neutral-programme-references-4.json';
import fifth from '../../../data/verified/rank-neutral-programme-references-5.json';
import {validateRankNeutralProgrammeReferencesCohort6,matchReviewedRankNeutralProgrammeInstitutionCohort6} from '@/lib/rank-neutral-programme-references-cohort6';
import {matchReviewedRankNeutralProgrammeInstitution,type RankNeutralProgrammeReferenceInstitution} from '@/lib/rank-neutral-programme-references';
import {programmeReferenceCandidate,resolveProgrammeReferences} from '@/lib/programme-reference-fallback';
const rows=validateRankNeutralProgrammeReferencesCohort6(manifest);
function profile(r:RankNeutralProgrammeReferenceInstitution){return {_id:'profile',name:r.institutionName,cityName:r.city,stateName:r.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:r.officialWebsite},courses:[] as unknown[],dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};}
describe('new government specialist programme source references',()=>{
 it('adds 32 exact source-only degree references across 18 new profiles, not active courses',async()=>{
  expect(rows).toHaveLength(18);expect(rows.flatMap(r=>r.programmes)).toHaveLength(32);
  expect(new Set([...first.institutions,...second.institutions,...third.institutions,...fourth.institutions,...fifth.institutions,...rows].map(r=>r.sourceId)).size).toBe(70);
  for(const r of rows){expect(matchReviewedRankNeutralProgrammeInstitutionCohort6(profile(r))).toEqual(r);expect(matchReviewedRankNeutralProgrammeInstitution(profile(r))).toEqual(r);expect(await resolveProgrammeReferences(profile(r),[],async()=>false)).toEqual(r.programmes);for(const p of r.programmes)for(const key of ['rank','courseId','fees','approval','seats','admissionOpen','eligibility','studyMode','durationMonths'])expect(p).not.toHaveProperty(key);}
 });
 it('does not infer degree duration or admission availability, retains historical/proposed NID pathway and exact locations',()=>{
  const mp=rows.find(r=>r.sourceId==='issuer-nid-madhya-pradesh')!;
  expect(mp.programmes[1]?.durationLabel).toContain('proposed');
  expect(mp.programmes[1]?.evidenceNote).toContain('proposed');
  expect(rows.find(r=>r.sourceId==='issuer-aiims-raebareli')?.programmes[0]?.durationLabel).toContain('not stated');
  expect(rows.find(r=>r.sourceId==='issuer-iiser-kolkata')?.city).toBe('Mohanpur');
  expect(rows.find(r=>r.sourceId==='issuer-iiser-thiruvananthapuram')?.city).toBe('Vithura');
  expect(rows.find(r=>r.sourceId==='issuer-iiser-berhampur')?.city).toBe('Laudigam');
  expect(rows.find(r=>r.sourceId==='issuer-aiims-rajkot')).toBeUndefined();
 });
 it('blocks changed source URL, query, forged identity or injected admission fields',()=>{
  for(const change of [(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.admissionsUrl+='?redirect=evil';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeSourceUrl='https://evil.example/';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeName='Fake course';},(d:typeof manifest)=>{Object.assign(d.institutions[0]!.programmes[0]!,{admissionOpen:true});},(d:typeof manifest)=>{d.institutions[1]=structuredClone(d.institutions[0]!);}]){const altered=structuredClone(manifest);change(altered);expect(()=>validateRankNeutralProgrammeReferencesCohort6(altered)).toThrow();}
  const changed=structuredClone(manifest),ap=changed.institutions.find(row=>row.sourceId==='issuer-nid-andhra-pradesh')!;
  ap.programmes[0]!.admissionsUrl='https://admissions.nid.edu/unreviewed';
  expect(()=>validateRankNeutralProgrammeReferencesCohort6(changed)).toThrow();
 });
 it('existing editor data and uncertain reads suppress fallback; ownership and permanent campus must match',async()=>{
  const p=profile(rows.find(r=>r.sourceId==='issuer-iiser-kolkata')!),read=vi.fn(async()=>false);
  for(const invalid of [{...p,ownership:'Private'},{...p,cityName:'Kolkata'},{...p,status:'draft'},{...p,isDeleted:true},{...p,dataSourceNote:p.dataSourceNote+' edited'},{...p,contact:{website:'https://evil.example'}}])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
  expect(programmeReferenceCandidate(p,[{status:'archived'}])).toBeNull();expect(programmeReferenceCandidate({...p,courses:['editor']},[])).toBeNull();expect(read).not.toHaveBeenCalled();
  for(const result of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>result)).toEqual([]);
  expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('unavailable')})).toEqual([]);
 });
});
