import {describe,it,expect} from 'vitest';
import {emptyIimgProfileInput,gradePoints,experiencePoints,iimgProfileScore,parseAcademicPercentage,parseExperienceMonths} from '@/lib/iimg-profile-score';
import {iimgReviewedScopes} from '@/lib/iimg-profile-score-source';
const scopes=iimgReviewedScopes(),general=scopes[0];
const complete=()=>({...emptyIimgProfileInput(),percentiles:{overall:'90',varc:'75',dilr:'75',qa:'75'},class10:'80',class12:'90',degree:'70',months:'12',nonMale:'yes' as const,nonEngineering:'no' as const,positiveRaw:true,academicEligibility:true,confirmed:true});
describe('official IIMG Stage 2 deterministic educational formula',()=>{
 it('reuses exact 10 CAT thresholds and stage-0 category-dependent degree minimums',()=>{
  expect(scopes.map(s=>[s.categoryLabel,s.sourceColumn,s.overall,s.varc,s.degreeMinimum])).toEqual([
  ['GENERAL','Non-PwBD CAT Cut-off',90,75,50],['GENERAL','PwBD CAT Cut-off',30,25,45],['EWS','Non-PwBD CAT Cut-off',75,60,50],['EWS','PwBD CAT Cut-off',30,25,45],['NC-OBC','Non-PwBD CAT Cut-off',75,60,50],['NC-OBC','PwBD CAT Cut-off',30,25,45],['SC','Non-PwBD CAT Cut-off',50,45,45],['SC','PwBD CAT Cut-off',30,25,45],['ST','Non-PwBD CAT Cut-off',30,25,45],['ST','PwBD CAT Cut-off',30,25,45]]);
  expect(scopes.every(s=>s.varc===s.dilr&&s.varc===s.qa)).toBe(true);
 });
 it('matches every exact Table 2 inclusive upper boundary and next representable percentage',()=>{
  for(const [p,expected] of [[0,1],[55,1],[55.000001,2],[60,2],[60.000001,3],[70,3],[70.000001,5],[80,5],[80.000001,8],[90,8],[90.000001,10],[100,10]])expect(gradePoints(p)).toBe(expected);
  expect(gradePoints(-1)).toBeNull();expect(gradePoints(100.01)).toBeNull();
 });
 it('matches work experience below/from/between/through/above exact boundaries',()=>{
  for(const [m,v] of [[0,0],[11,0],[12,.2],[13,.4],[24,2.6],[35,4.8],[36,5],[37,5],[100,5]])expect(experiencePoints(m)).toBe(v);
  expect(experiencePoints(-1)).toBeNull();expect(experiencePoints(12.5)).toBeNull();
 });
 it('calculates actual published components; CAT sectional thresholds do not add points',()=>{
  const r=iimgProfileScore(general,complete());
  expect(r).toMatchObject({status:'educational-score',components:{A:5,B:8,C:3,D:.2,E:1,F:0},academicTotal:17.2,ncat:.9});
  if(r.status!=='educational-score')throw new Error('invalid fixture');
  expect(r.nar).toBeCloseTo(17.2/37,12);
  expect(r.composite).toBeCloseTo(.65*.9+.35*17.2/37,12);
  expect(iimgProfileScore(general,{...complete(),percentiles:{overall:'90',varc:'99',dilr:'99',qa:'99'}})).toEqual(r);
  const perfect=iimgProfileScore(general,{...complete(),percentiles:{overall:'100',varc:'100',dilr:'100',qa:'100'},class10:'100',class12:'100',degree:'100',months:'36',nonMale:'yes',nonEngineering:'yes'});
  expect(perfect).toMatchObject({status:'educational-score',composite:1,academicTotal:37});
 });
 it('does not score below either eligibility minimum, unconfirmed prerequisites or missing dimensions',()=>{
  expect(iimgProfileScore(undefined,complete())).toEqual({status:'missing-scope'});
  expect(iimgProfileScore(general,{...complete(),degree:'49.999999'})).toEqual({status:'below-degree-minimum',minimum:50});
  expect(iimgProfileScore(general,{...complete(),percentiles:{...complete().percentiles,qa:'74.99'}})).toEqual({status:'below-cat-minimum',below:['qa']});
  expect(iimgProfileScore(scopes[1],{...complete(),degree:'45',percentiles:{overall:'30',varc:'25',dilr:'25',qa:'25'}}).status).toBe('educational-score');
  for(const input of [{...complete(),positiveRaw:false},{...complete(),academicEligibility:false},{...complete(),confirmed:false}])expect(iimgProfileScore(general,input).status).toBe('prerequisites-unconfirmed');
  for(const input of [{...complete(),nonMale:'' as const},{...complete(),nonEngineering:'' as const},{...complete(),months:''},{...complete(),class12:'100.1'},{...complete(),percentiles:{...complete().percentiles,overall:'900'}}])expect(iimgProfileScore(general,input).status).toBe('invalid-or-missing');
 });
 it('strict whole or bounded fractional inputs reject prefixes, exponents, negatives and missing values',()=>{
  for(const s of ['','101','-1','55x','55.0000001','1e2','100.000001','0'.repeat(65)])expect(parseAcademicPercentage(s)).toBeNull();
  for(const s of ['','12.5','-1','1e2','12x','0'.repeat(65)])expect(parseExperienceMonths(s)).toBeNull();
  expect(parseAcademicPercentage('55.000001')).toBe(55.000001);
  expect(parseExperienceMonths('12')).toBe(12);
 });
});
