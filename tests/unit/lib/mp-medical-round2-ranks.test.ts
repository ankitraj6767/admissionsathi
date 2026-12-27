import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/mp-medical-2026-revised-round2.json';
import {mpMedicalR2Data,parseMpMedicalR2Ranks} from '@/lib/mp-medical-round2-ranks';
import {MP_MEDICAL_R2_DEFAULT,MP_MEDICAL_R2_COURSES,MP_MEDICAL_R2_TYPES,MP_MEDICAL_R2_CLASSES,MP_MEDICAL_R2_DOMICILES,MP_MEDICAL_R2_REPORT,parseMpMedicalR2Filters,queryMpMedicalR2Rows,parseMpMedicalR2Air,mpMedicalR2Relation} from '@/lib/mp-medical-round2-filters';
describe('MP revised Round 2 exact historical rank and score source',()=>{
 it('reconciles source totals, exact institute and published independent fields',()=>{
  const d=mpMedicalR2Data;
  expect(d.records).toHaveLength(358);expect(new Set(d.records.map(r=>r.code)).size).toBe(47);
  expect(Object.values(d.courseRows).reduce((a,b)=>a+b,0)).toBe(358);
  expect(Object.values(d.domicileRows).reduce((a,b)=>a+b,0)).toBe(358);
  expect(d.records.reduce((a,r)=>a+r.totalAllotted,0)).toBe(2243);
  expect(d.records[0]).toMatchObject({code:'133',instituteType:'GOVT',course:'MBBS',openingAir:32816,closingAir:40661,openingScore:556,closingScore:546,categoryClass:'EWS/X/OP',totalAllotted:4,domicile:'YES',needToReport:'YES',page:1,row:1});
 });
 it('every exact scope occurs once, max20 client rows, no merged category/class/domicile/status',()=>{
  let total=0;
  for(const course of MP_MEDICAL_R2_COURSES)for(const instituteType of MP_MEDICAL_R2_TYPES)for(const categoryClass of MP_MEDICAL_R2_CLASSES)for(const domicile of MP_MEDICAL_R2_DOMICILES)for(const needToReport of MP_MEDICAL_R2_REPORT){
   const f={course,instituteType,categoryClass,domicile,needToReport};
   const rows=queryMpMedicalR2Rows(mpMedicalR2Data.records,f);total+=rows.length;
   expect(rows.length).toBeLessThanOrEqual(20);
   expect(rows.every(r=>r.course===course&&r.instituteType===instituteType&&r.categoryClass===categoryClass&&r.domicile===domicile&&r.needToReport===needToReport)).toBe(true);
  }
  expect(total).toBe(358);
  expect(queryMpMedicalR2Rows(mpMedicalR2Data.records,{course:'MBBS',instituteType:'Private',categoryClass:'NRI',domicile:'NO',needToReport:'YES'})).toHaveLength(8);
 });
 it('rejects altered rank/score/count/status/identity/source, duplicate/reversed ranges',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const bad of [change({openingAir:32817}),change({closingScore:545}),change({totalAllotted:5}),change({domicile:'NO'}),change({needToReport:'NO'}),change({code:'134'}),change({categoryClass:'UR/X/OP'}),change({openingAir:40662}),change({openingScore:545}),{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseMpMedicalR2Ranks(bad)).toThrow();
 });
 it('rejects malformed, alias or repeated exact filters',()=>{
  expect(parseMpMedicalR2Filters({})).toEqual(MP_MEDICAL_R2_DEFAULT);
  for(const f of [{course:'M.B.B.S.'},{categoryClass:'UR'},{categoryClass:['UR/X/OP','EWS/X/OP']},{domicile:['YES','NO']},{needToReport:'NO'},{instituteType:'Government'}])expect(parseMpMedicalR2Filters(f)).toBeNull();
 });
 it('accepts only complete positive integer AI rank and compares inclusive bounds',()=>{
  for(const raw of ['1,000','1e3','1.2','0','001',' 100','3000001','1'.repeat(100)])expect(parseMpMedicalR2Air(raw)).toBeNull();
  expect(parseMpMedicalR2Air('32816')).toBe(32816);
  const r={openingAir:32816,closingAir:40661};
  expect(mpMedicalR2Relation(32815,r)).toBe('earlier');expect(mpMedicalR2Relation(32816,r)).toBe('within');expect(mpMedicalR2Relation(40661,r)).toBe('within');expect(mpMedicalR2Relation(40662,r)).toBe('later');
 });
});
