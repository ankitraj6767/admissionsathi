import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/mp-medical-2026-round1.json';
import {mpMedicalR1Data,parseMpMedicalR1Ranks} from '@/lib/mp-medical-round1-ranks';
import {MP_MEDICAL_R1_DEFAULT,MP_MEDICAL_R1_COURSES,MP_MEDICAL_R1_TYPES,MP_MEDICAL_R1_CLASSES,MP_MEDICAL_R1_DOMICILES,parseMpMedicalR1Filters,queryMpMedicalR1Rows,parseMpMedicalR1Air,mpMedicalR1Relation} from '@/lib/mp-medical-round1-filters';
describe('MP Round 1 exact historical rank and score source',()=>{
 it('reconciles source totals, exact institute and published independent fields',()=>{
  const d=mpMedicalR1Data;
  expect(d.records).toHaveLength(541);expect(new Set(d.records.map(r=>r.code)).size).toBe(47);
  expect(Object.values(d.courseRows).reduce((a,b)=>a+b,0)).toBe(541);
  expect(Object.values(d.domicileRows).reduce((a,b)=>a+b,0)).toBe(541);
  expect(d.records.reduce((a,r)=>a+r.totalAllotted,0)).toBe(6169);
  expect(d.records[0]).toMatchObject({code:'133',instituteType:'GOVT',course:'MBBS',openingAir:197714,closingAir:197714,openingScore:434,closingScore:434,categoryClass:'EWS/GS/OP',totalAllotted:1,domicile:'YES',page:1,row:1});
 });
 it('every exact scope occurs once, max20 client rows, no merged category/class/domicile',()=>{
  let total=0;
  for(const course of MP_MEDICAL_R1_COURSES)for(const instituteType of MP_MEDICAL_R1_TYPES)for(const categoryClass of MP_MEDICAL_R1_CLASSES)for(const domicile of MP_MEDICAL_R1_DOMICILES){
   const f={course,instituteType,categoryClass,domicile};
   const rows=queryMpMedicalR1Rows(mpMedicalR1Data.records,f);total+=rows.length;
   expect(rows.length).toBeLessThanOrEqual(20);
   expect(rows.every(r=>r.course===course&&r.instituteType===instituteType&&r.categoryClass===categoryClass&&r.domicile===domicile)).toBe(true);
  }
  expect(total).toBe(541);
  expect(queryMpMedicalR1Rows(mpMedicalR1Data.records,{course:'MBBS',instituteType:'Private',categoryClass:'NRI',domicile:'YES'})).toHaveLength(12);
 });
 it('rejects altered rank/score/count/status/identity/source, duplicate/reversed ranges',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const bad of [change({openingAir:32817}),change({closingScore:545}),change({totalAllotted:5}),change({domicile:'NO'}),change({needToReport:'YES'}),change({code:'134'}),change({categoryClass:'UR/X/OP'}),change({openingAir:40662}),change({openingScore:545}),{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseMpMedicalR1Ranks(bad)).toThrow();
 });
 it('rejects malformed, alias or repeated exact filters',()=>{
  expect(parseMpMedicalR1Filters({})).toEqual(MP_MEDICAL_R1_DEFAULT);
  for(const f of [{course:'M.B.B.S.'},{categoryClass:'UR'},{categoryClass:['UR/X/OP','EWS/X/OP']},{domicile:['YES','NO']},{needToReport:'NO'},{instituteType:'Government'}])expect(parseMpMedicalR1Filters(f)).toBeNull();
 });
 it('accepts only complete positive integer AI rank and compares inclusive bounds',()=>{
  for(const raw of ['1,000','1e3','1.2','0','001',' 100','3000001','1'.repeat(100)])expect(parseMpMedicalR1Air(raw)).toBeNull();
  expect(parseMpMedicalR1Air('32816')).toBe(32816);
  const r={openingAir:32816,closingAir:40661};
  expect(mpMedicalR1Relation(32815,r)).toBe('earlier');expect(mpMedicalR1Relation(32816,r)).toBe('within');expect(mpMedicalR1Relation(40661,r)).toBe('within');expect(mpMedicalR1Relation(40662,r)).toBe('later');
 });
});
