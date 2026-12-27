import {describe,it,expect} from 'vitest';
import {VGSOM_POLICY,emptyArInput,parseVgsomPercent,parseVgsomDays,vgsomRating,vgsomExperience,vgsomApplicationRating} from '@/lib/vgsom-application-rating';
const base={...emptyArInput(),route:'technical' as const,class10:'85',class12:'75',bachelors:'80',postgraduate:'no' as const,professional:'yes' as const,days:'730',confirmed:true};
describe('VGSoM published AR component only',()=>{
 it('matches all literal lower bounds and abstains under each lowest supported band',()=>{
  for(const band of Object.keys(VGSOM_POLICY.bands) as (keyof typeof VGSOM_POLICY.bands)[]){
   const bins=VGSOM_POLICY.bands[band];
   bins.forEach(([minimum,points],index)=>{
    expect(vgsomRating(band,minimum)).toBe(points);
    expect(vgsomRating(band,minimum-0.000001)).toBe(bins[index+1]?.[1]??null);
   });
  }
 });
 it('preserves exact six-place coefficients at all experience boundaries',()=>{
  for(const [days,rating] of [[0,0],[179,0],[180,2],[730,3.9998],[731,3.996354],[1827,0.000338],[1828,0]])expect(vgsomExperience(days)).toBeCloseTo(rating,6);
  expect(vgsomExperience(-1)).toBeNull();expect(vgsomExperience(180.1)).toBeNull();
 });
 it('computes only exact technical and other bachelor/master routes',()=>{
  expect(vgsomApplicationRating(base)).toEqual({status:'application-rating-only',components:{A:3,B:3,C:6,D:null,E:null,F:1,G:3.9998},total:16.9998});
  expect(vgsomApplicationRating({...base,route:'masters',bachelors:'80',masters:'75',postgraduate:'yes'})).toEqual({status:'application-rating-only',components:{A:3,B:3,C:null,D:4,E:3,F:2,G:3.9998},total:18.9998});
 });
 it('abstains missing, malformed, unconfirmed, and below table ranges instead of zero',()=>{
  expect(vgsomApplicationRating({...base,confirmed:false})).toEqual({status:'unconfirmed'});
  expect(vgsomApplicationRating({...base,bachelors:'59.999999'})).toEqual({status:'unlisted-band'});
  expect(vgsomApplicationRating({...base,days:'730abc'})).toEqual({status:'missing-input'});
  expect(vgsomApplicationRating({...base,route:'masters',masters:''})).toEqual({status:'missing-input'});
  expect(vgsomApplicationRating({...base,professional:''})).toEqual({status:'missing-input'});
 });
 it('rejects whole malformed or oversized values without prefix truncation',()=>{
  for(const s of ['','NaN','-1','100.01','1e2','80%','7150','70.9999999','1'.repeat(65)])expect(parseVgsomPercent(s)).toBeNull();
  for(const s of ['','-1','1.5','1e3','9'.repeat(65)])expect(parseVgsomDays(s)).toBeNull();
  expect(parseVgsomPercent('59.999999')).toBe(59.999999);
  expect(parseVgsomDays('0')).toBe(0);
 });
});
