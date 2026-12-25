import {describe,expect,it,vi} from 'vitest';
import manifest from '../../../data/verified/rank-neutral-programme-references-4.json';
import first from '../../../data/verified/rank-neutral-programme-references-1.json';
import second from '../../../data/verified/rank-neutral-programme-references-2.json';
import third from '../../../data/verified/rank-neutral-programme-references-3.json';
import {validateRankNeutralProgrammeReferencesCohort4,matchReviewedRankNeutralProgrammeInstitutionCohort4} from '@/lib/rank-neutral-programme-references-cohort4';
import {matchReviewedRankNeutralProgrammeInstitution,type RankNeutralProgrammeReferenceInstitution} from '@/lib/rank-neutral-programme-references';
import {programmeReferenceCandidate,resolveProgrammeReferences} from '@/lib/programme-reference-fallback';
const rows=validateRankNeutralProgrammeReferencesCohort4(manifest);
function profile(r:RankNeutralProgrammeReferenceInstitution){return {_id:'profile',name:r.institutionName,cityName:r.city,stateName:r.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:r.officialWebsite},courses:[] as unknown[],dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};}
describe('additional government engineering programme references',()=>{
 it('adds 24 exact source-only degrees at twelve uncovered campuses',async()=>{
  expect(rows).toHaveLength(12);
  expect(rows.flatMap(r=>r.programmes)).toHaveLength(24);
  expect(new Set([...first.institutions,...second.institutions,...third.institutions,...rows].map(r=>r.sourceId)).size).toBe(40);
  for(const r of rows){
   expect(matchReviewedRankNeutralProgrammeInstitutionCohort4(profile(r))).toEqual(r);
   expect(matchReviewedRankNeutralProgrammeInstitution(profile(r))).toEqual(r);
   expect(await resolveProgrammeReferences(profile(r),[],async()=>false)).toEqual(r.programmes);
   expect(r).not.toHaveProperty('rankingSource');
   for(const p of r.programmes)for(const key of ['fee','courseId','approval','seats','eligibility','admissionOpen','rank'])expect(p).not.toHaveProperty(key);
  }
 });
 it('preserves exact campus and historical scope, distinct fields and academic duration basis',()=>{
  expect(rows.find(r=>r.sourceId==='issuer-nit-arunachal-pradesh')?.city).toBe('Jote');
  expect(rows.find(r=>r.sourceId==='issuer-nit-sikkim')?.city).toBe('Ravangla');
  expect(rows.find(r=>r.sourceId==='issuer-nit-uttarakhand')?.programmes.every(p=>p.evidenceNote?.includes('Sumari'))).toBe(true);
  expect(rows.find(r=>r.sourceId==='issuer-nit-andhra-pradesh')?.programmes.every(p=>p.durationLabel.startsWith('Minimum 4 academic years'))).toBe(true);
  expect(rows.find(r=>r.sourceId==='issuer-nit-mizoram')?.programmes.map(p=>p.programmeName)).toEqual(['B.Tech. in Mathematics & Computing','B.Tech. in Chemical Science & Technology']);
  expect(rows.find(r=>r.sourceId==='issuer-iiitdm-kurnool')?.programmes.every(p=>p.durationLabel==='4 years'&&p.evidenceNote?.includes('five-year dual'))).toBe(true);
 });
 it('rejects unreviewed queries, false eligibility, changed branch and duplicate identity',()=>{
  for(const change of [(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.admissionsUrl+='&redirect=https://evil.example';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeName='Other engineering';},(d:typeof manifest)=>{Object.assign(d.institutions[0]!.programmes[0]!,{eligible:true});},(d:typeof manifest)=>{d.institutions[1]=structuredClone(d.institutions[0]!);}]){const altered=structuredClone(manifest);change(altered);expect(()=>validateRankNeutralProgrammeReferencesCohort4(altered)).toThrow();}
 });
 it('fails closed on altered ownership/provenance or unresolved/any stored programme relations',async()=>{
  const p=profile(rows[0]!), read=vi.fn(async()=>false);
  for(const invalid of [{...p,ownership:'Private'},{...p,cityName:'Other'},{...p,status:'draft'},{...p,isDeleted:true},{...p,dataSourceNote:p.dataSourceNote+' altered'},{...p,contact:{website:'https://evil.example'}}])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
  expect(programmeReferenceCandidate(p,[{status:'active'}])).toBeNull();
  expect(programmeReferenceCandidate({...p,courses:['editor']},[])).toBeNull();
  expect(read).not.toHaveBeenCalled();
  for(const v of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>v)).toEqual([]);
  expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('unknown')})).toEqual([]);
 });
});
