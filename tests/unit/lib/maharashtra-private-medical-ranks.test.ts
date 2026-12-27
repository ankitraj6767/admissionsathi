import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/maharashtra-private-medical-2025-26.json';
import {mahaPrivateMedicalData,parseMahaPrivateMedical,queryMahaPrivateMedical,MAHA_PRIVATE_MEDICAL_QUOTAS} from '@/lib/maharashtra-private-medical-ranks';
describe('Maharashtra private MBBS/BDS exact retrospective source',()=>{
 it('preserves all private course rows, paired/last-only records and blank counts',()=>{
  const d=mahaPrivateMedicalData;
  expect(d.records).toHaveLength(471);expect(d.collegeCodes).toBe(50);expect(d.reconciledNumericSlots).toBe(2600);
  expect([d.pairedRows,d.lastOnlyRows,d.pairedBlank,d.lastBlank]).toEqual([422,49,78,251]);
  expect(d.records[0]).toEqual({page:3,sr:1,code:'01105',name:'K J Somaiya MC, MUMBAI',course:'M.B.B.S.',quota:'SC',firstAir:111917,lastAir:123934,firstMarks:456,lastMarks:449});
  expect(d.records.find(r=>r.code==='01105'&&r.quota==='NRI')).toMatchObject({firstAir:null,lastAir:175296,firstMarks:null,lastMarks:419});
 });
 it('each exact course/quota scope partitions all records once and separates first/last-only',()=>{
  let total=0,blanks=0;
  for(const course of ['M.B.B.S.','B.D.S.'])for(const quota of MAHA_PRIVATE_MEDICAL_QUOTAS){
   const q=queryMahaPrivateMedical({course,quota})!;
   total+=q.rows.length;blanks+=q.blankRows;
   expect(q.rows.every(r=>r.course===course&&r.quota===quota&&(r.firstAir===null)===q.lastOnly)).toBe(true);
   expect(q.rows.length).toBeLessThanOrEqual(25);
  }
  expect(total).toBe(471);expect(blanks).toBe(329);
  expect(queryMahaPrivateMedical({})?.rows).toHaveLength(25);
  expect(queryMahaPrivateMedical({course:'B.D.S.',quota:'NRI'})?.rows).toHaveLength(25);
  expect(queryMahaPrivateMedical({course:'M.B.B.S.',quota:'D1'})?.rows).toHaveLength(0);
 });
 it('rejects inferred quota/course aliases and repeated scope',()=>{
  for(const f of [{course:'MBBS'},{quota:'OBC-NCL'},{quota:['OPEN','SC']},{course:['B.D.S.','M.B.B.S.']}])expect(queryMahaPrivateMedical(f)).toBeNull();
 });
 it('fails closed if literal source or rank/mark cells are changed',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...v}:r)});
  for(const v of [{...raw,metric:'NEET rank'},patch({firstAir:111918}),patch({lastMarks:448}),patch({firstAir:null}),patch({course:'B.D.S.'}),patch({name:'Other college'}),{...raw,source:'https://example.com/'}])expect(()=>parseMahaPrivateMedical(v)).toThrow();
 });
});
