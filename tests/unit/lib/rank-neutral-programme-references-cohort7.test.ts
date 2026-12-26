import {describe,expect,it,vi} from 'vitest';
import manifest from '../../../data/verified/rank-neutral-programme-references-7.json';
import first from '../../../data/verified/rank-neutral-programme-references-1.json';
import second from '../../../data/verified/rank-neutral-programme-references-2.json';
import third from '../../../data/verified/rank-neutral-programme-references-3.json';
import fourth from '../../../data/verified/rank-neutral-programme-references-4.json';
import fifth from '../../../data/verified/rank-neutral-programme-references-5.json';
import sixth from '../../../data/verified/rank-neutral-programme-references-6.json';
import {validateRankNeutralProgrammeReferencesCohort7,matchReviewedRankNeutralProgrammeInstitutionCohort7} from '@/lib/rank-neutral-programme-references-cohort7';
import {matchReviewedRankNeutralProgrammeInstitution,type RankNeutralProgrammeReferenceInstitution} from '@/lib/rank-neutral-programme-references';
import {programmeReferenceCandidate,resolveProgrammeReferences} from '@/lib/programme-reference-fallback';
const rows=validateRankNeutralProgrammeReferencesCohort7(manifest);
function profile(r:RankNeutralProgrammeReferenceInstitution){return {_id:'profile',name:r.institutionName,cityName:r.city,stateName:r.state,ownership:'Government',status:'published',isDeleted:false,contact:{website:r.officialWebsite},courses:[] as unknown[],dataSourceNote:'Official institution identity ('+r.sourceId+'): '+r.governmentSource+'. Campus: '+r.locationSource+'. Rank and other metrics not verified.'};}
describe('agriculture and humanities government source-only programme examples',()=>{
 it('adds 30 exact degree references at 11 new campuses, 81 distinct government source profiles in total',async()=>{
  expect(rows).toHaveLength(11);expect(rows.flatMap(r=>r.programmes)).toHaveLength(30);
  expect(new Set([...first.institutions,...second.institutions,...third.institutions,...fourth.institutions,...fifth.institutions,...sixth.institutions,...rows].map(r=>r.sourceId)).size).toBe(81);
  for(const r of rows){expect(matchReviewedRankNeutralProgrammeInstitutionCohort7(profile(r))).toEqual(r);expect(matchReviewedRankNeutralProgrammeInstitution(profile(r))).toEqual(r);expect(await resolveProgrammeReferences(profile(r),[],async()=>false)).toEqual(r.programmes);for(const p of r.programmes)for(const key of ['rank','courseId','fees','approval','seats','admissionOpen','eligibility','studyMode','durationMonths'])expect(p).not.toHaveProperty(key);}
 });
 it('preserves exact campus scope instead of combining constituent, affiliate or historic category admissions',()=>{
  const birsa=rows.find(r=>r.sourceId==='issuer-birsa-agricultural-university')!;
  expect(birsa.programmes[1]?.durationLabel).toContain('Conflicting');
  const mpkv=rows.find(r=>r.sourceId==='issuer-mahatma-phule-krishi-vidyapeeth')!;
  expect(mpkv.programmes.map(p=>p.programmeName)).toEqual(['B.Tech. (Agricultural Engineering)','M.Sc. (Agriculture)']);
  expect(rows.find(r=>r.sourceId==='issuer-maulana-azad-national-urdu-university')?.programmes.every(p=>p.programmeName.includes('Secondary')&&p.durationLabel==='4 years')).toBe(true);
  expect(rows.find(r=>r.sourceId==='issuer-english-foreign-languages-university')?.programmes.every(p=>p.durationLabel==='8 semesters'&&p.sourceScope?.includes('2026–27'))).toBe(true);
  expect(rows.find(r=>r.sourceId==='issuer-central-university-kerala')?.city).toBe('Periye');
 });
 it('rejects tampered queries, source scopes, admission data, changed identity and duplicate records',()=>{
  for(const mutate of [(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.admissionsUrl+='?redirect=evil';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeSourceUrl='https://evil.example/';},(d:typeof manifest)=>{d.institutions[0]!.programmes[0]!.programmeName='Fake course';},(d:typeof manifest)=>{Object.assign(d.institutions[0]!.programmes[0]!,{admissionOpen:true});},(d:typeof manifest)=>{d.institutions[1]=structuredClone(d.institutions[0]!);}]){const altered=structuredClone(manifest);mutate(altered);expect(()=>validateRankNeutralProgrammeReferencesCohort7(altered)).toThrow();}
  const changed=structuredClone(manifest),pdkv=changed.institutions.find(row=>row.sourceId==='issuer-dr-panjabrao-deshmukh-krishi-vidyapeeth')!;
  pdkv.programmes[0]!.admissionsUrl='https://www.pdkv.ac.in/?page_id=141&extra=secret';
  expect(()=>validateRankNeutralProgrammeReferencesCohort7(changed)).toThrow();
 });
 it('exact published government + campus identity required; stored editor data or DB-read uncertainty suppresses fallback',async()=>{
  const p=profile(rows.find(r=>r.sourceId==='issuer-maulana-azad-national-urdu-university')!),read=vi.fn(async()=>false);
  for(const invalid of [{...p,ownership:'Private'},{...p,cityName:'Darbhanga'},{...p,status:'draft'},{...p,isDeleted:true},{...p,dataSourceNote:p.dataSourceNote+' edited'},{...p,contact:{website:'https://evil.example'}}])expect(await resolveProgrammeReferences(invalid,[],read)).toEqual([]);
  expect(programmeReferenceCandidate(p,[{status:'archived'}])).toBeNull();expect(programmeReferenceCandidate({...p,courses:['editor']},[])).toBeNull();expect(read).not.toHaveBeenCalled();
  for(const result of [true,null])expect(await resolveProgrammeReferences(p,[],async()=>result)).toEqual([]);
  expect(await resolveProgrammeReferences(p,[],async()=>{throw new Error('unavailable')})).toEqual([]);
 });
});
