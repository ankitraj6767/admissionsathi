import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/kerala-2026-medical-phase1-and-phase2.json';
import oldRaw from '../../../data/verified/kerala-2026-medical-second-phase-last-ranks.json';
import {keralaMedicalAdditionalData,parseKeralaMedicalAdditional,queryKeralaMedicalAdditional,KERALA_MEDICAL_ADDITIONAL_CATEGORIES} from '@/lib/kerala-medical-phase1-and-self-financing-ranks';
describe('Kerala UG medical additional official last rank evidence',()=>{
 it('reconciles complete phase sources including private Type S and original Other Categories',()=>{
  const [a,b]=keralaMedicalAdditionalData.phases;
  expect([a.sourceRows,b.sourceRows]).toEqual([58,59]);
  expect([a.physicalCells,b.physicalCells]).toEqual([1037,1070]);
  expect([a.namedNumeric,b.namedNumeric]).toEqual([616,633]);
  expect([a.numericG,a.numericS,b.numericG,b.numericS]).toEqual([229,387,231,402]);
  expect([a.otherNonblank,b.otherNonblank]).toEqual([53,54]);
  expect(a.records[0]).toMatchObject({course:'MBBS',collegeCode:'ALP',ranks:{SM:'625',KN:'5845'},otherCategoriesRaw:'DA:11211, DM:16573, PD:31904, PT:1, SD:1239, XS:808'});
 });
 it('matches all 231 existing Phase 2 G cells without re-exposing them',()=>{
  type OldCell={course:string;collegeCode:string;collegeName:string;typeCode:string;category:string;rankRaw:string};
  const old=(oldRaw as {records:OldCell[]}).records.map(r=>JSON.stringify([r.course,r.collegeCode,r.collegeName,r.typeCode,r.category,r.rankRaw])).sort();
  const actual=keralaMedicalAdditionalData.phases[1].records.filter(r=>r.typeCode==='G').flatMap(r=>Object.entries(r.ranks).filter(([,v])=>v!=='-').map(([k,v])=>JSON.stringify([r.course,r.collegeCode,r.collegeName,r.typeCode,k,v]))).sort();
  expect(actual).toHaveLength(231);expect(actual).toEqual(old);
  expect(queryKeralaMedicalAdditional({phase:'phase2',typeCode:'G'})).toBeNull();
  expect(queryKeralaMedicalAdditional({phase:'phase2',typeCode:'all'})).toBeNull();
 });
 it('partitions precisely the 1018 additional numeric cells',()=>{
  let total=0;
  for(const phase of ['phase1','phase2'])for(const course of ['MBBS','BDS'])for(const category of KERALA_MEDICAL_ADDITIONAL_CATEGORIES)for(const typeCode of phase==='phase1'?['G','S']:['S']){
   const q=queryKeralaMedicalAdditional({phase,course,category,typeCode})!;
   expect(q.numericRows.every(r=>r.course===course&&r.typeCode===typeCode&&r.rankRaw===r.ranks[category]&&r.rankRaw!=='-')).toBe(true);
   total+=q.numericRows.length;
  }
  expect(total).toBe(1018);expect(queryKeralaMedicalAdditional({})?.numericRows).toHaveLength(30);
 });
 it('rejects invalid scope and fails closed on altered source values or Other Categories',()=>{
  for(const q of [{phase:'phase3'},{category:'Other Categories'},{category:['SM','EZ']},{course:'M.B.B.S.'},{typeCode:'Private'}])expect(queryKeralaMedicalAdditional(q)).toBeNull();
  const patch=(v:Record<string,unknown>)=>({...raw,phases:raw.phases.map((p,i)=>i===0?{...p,records:p.records.map((r,j)=>j===0?{...r,...v}:r)}:p)});
  for(const v of [{...raw,metric:'AIR'},patch({ranks:{...raw.phases[0].records[0].ranks,SM:'626'}}),patch({otherCategoriesRaw:''}),patch({typeCode:'S'}),patch({page:4})])expect(()=>parseKeralaMedicalAdditional(v)).toThrow();
 });
});
