import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/maharashtra-bums-allied-2025-26.json';
import {mahaBumsAlliedData,parseMahaBumsAllied,queryMahaBumsAllied,MAHA_BUMS_ALLIED_QUOTAS} from '@/lib/maharashtra-bums-allied-ranks';
describe('Maharashtra BUMS and allied exact retrospective report',()=>{
 it('preserves complete scoped row counts, marks and partial paired cell',()=>{
  const d=mahaBumsAlliedData;
  expect(d.records).toHaveLength(66);expect(d.collegeCodes).toBe(14);expect(d.reconciledNumericSlots).toBe(728);
  expect([d.pairedRows,d.lastOnlyRows,d.pairedBlank,d.lastBlank,d.partialMarks]).toEqual([55,11,85,73,1]);
  expect(d.records[0]).toMatchObject({page:15,sr:1,code:'5101',course:'B.U.M.S.',instituteType:'GOVERNMENT/AIDED',quota:'OPEN',firstAir:111606,lastAir:428000,firstMarks:456,lastMarks:305});
  expect(d.records.find(r=>r.code==='7205'&&r.quota==='NT2')).toMatchObject({firstAir:2196463,lastAir:2196463,firstMarks:null,lastMarks:-3});
  expect(d.records.find(r=>r.code==='5104'&&r.quota==='NRI')).toMatchObject({firstAir:null,firstMarks:null,lastAir:899574,lastMarks:179});
 });
 it('all exact course/type/quota scopes partition 66 rows and 158 empty scopes',()=>{
  let total=0,blank=0;
  for(const course of ['B.U.M.S.','O.T.','B.A.S.L.P.'])for(const instituteType of course==='B.U.M.S.'?['PRIVATE','GOVERNMENT/AIDED']:['GOVERNMENT/AIDED'])for(const quota of MAHA_BUMS_ALLIED_QUOTAS){
   const q=queryMahaBumsAllied({course,instituteType,quota})!;total+=q.rows.length;blank+=q.blankRows;
   expect(q.rows.every(r=>r.course===course&&r.instituteType===instituteType&&r.quota===quota&&(r.firstAir===null)===q.lastOnly)).toBe(true);
  }
  expect(total).toBe(66);expect(blank).toBe(158);
  expect(queryMahaBumsAllied({})?.rows).toHaveLength(5);
  expect(queryMahaBumsAllied({course:'O.T.',quota:'NT2'})?.rows).toHaveLength(2);
 });
 it('rejects B.P.&O. metric-conflict course, unsupported aliases and private allied scopes',()=>{
  for(const f of [{course:'B.P.&O.'},{course:'BUMS'},{course:'O.T.',instituteType:'PRIVATE'},{course:'B.A.S.L.P.',instituteType:'PRIVATE'},{quota:'OBC-NCL'},{quota:['OPEN','SC']}])expect(queryMahaBumsAllied(f)).toBeNull();
 });
 it('fails closed when tied AIR gets an invented first mark or source values are changed',()=>{
  const changed=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map(r=>r.code==='7205'&&r.quota==='NT2'?{...r,...patch}:r)});
  for(const v of [{...raw,metric:'NEET rank'},changed({firstMarks:-3}),changed({lastMarks:0}),changed({firstAir:null}),changed({course:'B.P.&O.'}),changed({name:'Other college'})])expect(()=>parseMahaBumsAllied(v)).toThrow();
 });
});
