import {describe,expect,it,vi} from 'vitest';
import manifest from '../../../data/verified/rank-neutral-programme-references-5.json';
import first from '../../../data/verified/rank-neutral-programme-references-1.json';
import second from '../../../data/verified/rank-neutral-programme-references-2.json';
import third from '../../../data/verified/rank-neutral-programme-references-3.json';
import fourth from '../../../data/verified/rank-neutral-programme-references-4.json';
import {validateRankNeutralProgrammeReferencesCohort5,matchReviewedRankNeutralProgrammeInstitutionCohort5} from '@/lib/rank-neutral-programme-references-cohort5';
import {matchReviewedRankNeutralProgrammeInstitution,type RankNeutralProgrammeReferenceInstitution} from '@/lib/rank-neutral-programme-references';
import {programmeReferenceCandidate,resolveProgrammeReferences} from '@/lib/programme-reference-fallback';
const rows=validateRankNeutralProgrammeReferencesCohort5(manifest);
function profile(r:RankNeutralProgrammeReferenceInstitution){return {_id:'profile',name:r.institutionName,cityName:r.city,stateName:r.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:r.officialWebsite},courses:[] as unknown[],dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};}
describe('remaining regional government programme source references',()=>{
 it('adds 18 source-only references across 12 uncovered profiles, reaching all 52 government identities',async()=>{
  expect(rows).toHaveLength(12);expect(rows.flatMap(r=>r.programmes)).toHaveLength(18);
  expect(new Set([...first.institutions,...second.institutions,...third.institutions,...fourth.institutions,...rows].map(r=>r.sourceId)).size).toBe(52);
  for(const r of rows){expect(matchReviewedRankNeutralProgrammeInstitutionCohort5(profile(r))).toEqual(r);expect(matchReviewedRankNeutralProgrammeInstitution(profile(r))).toEqual(r);expect(await resolveProgrammeReferences(profile(r),[],async()=>false)).toEqual(r.programmes);for(const p of r.programmes)for(const key of ['rank','courseId','fees','approval','seats','admissionOpen','eligibility'])expect(p).not.toHaveProperty(key);}
 });
 it('retains exact campus boundaries and historical or uncertain duration',()=>{
  const k=rows.find(r=>r.sourceId==='issuer-central-university-kashmir')!;
  expect(k.officialWebsite).toBe('https://cukashmir.ac.in/');
  expect(k.programmes[0]!.programmeSourceUrl).toMatch(/^https:\/\/docs.cukashmir.in\//);
  expect(matchReviewedRankNeutralProgrammeInstitutionCohort5({...profile(k),contact:{website:'https://www.cukashmir.in/'}})).toBeNull();
  expect(rows.find(r=>r.sourceId==='issuer-goa-university')!.programmes.every(p=>p.evidenceNote?.includes('5 March 2027'))).toBe(true);
  expect(rows.find(r=>r.sourceId==='issuer-baba-ghulam-shah-badshah-university')!.programmes[0]?.sourceScope).toContain('Rajouri only');
  expect(rows.find(r=>r.sourceId==='issuer-university-ladakh')!.programmes.every(p=>p.sourceScope?.includes('Leh campus'))).toBe(true);
  expect(rows.find(r=>r.sourceId==='issuer-central-university-himachal-pradesh')!.programmes[0]?.durationLabel).toContain('not stated');
 });
 it('rejects unreviewed alternate and query hosts, modified facts, inferred open and duplicates',()=>{
  for(const change of [(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.admissionsUrl+='?redirect=https://evil.example';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeSourceUrl='https://www.cukashmir.in/';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeName='Other programme';},(d:typeof manifest)=>{Object.assign(d.institutions[0]!.programmes[0]!,{admissionOpen:true});},(d:typeof manifest)=>{d.institutions[1]=structuredClone(d.institutions[0]!);}]){const altered=structuredClone(manifest);change(altered);expect(()=>validateRankNeutralProgrammeReferencesCohort5(altered)).toThrow();}
 });
 it('blocks changed ownership/campus/provenance and any stored relation or uncertain read',async()=>{
  const p=profile(rows[0]!),read=vi.fn(async()=>false);
  for(const invalid of [{...p,ownership:'Private'},{...p,cityName:'Yangang'},{...p,status:'draft'},{...p,isDeleted:true},{...p,dataSourceNote:p.dataSourceNote+' edit'},{...p,contact:{website:'https://evil.example'}}])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
  expect(programmeReferenceCandidate(p,[{status:'active'}])).toBeNull();expect(programmeReferenceCandidate({...p,courses:['editor']},[])).toBeNull();expect(read).not.toHaveBeenCalled();
  for(const result of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>result)).toEqual([]);
  expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('unavailable')})).toEqual([]);
 });
});
