import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/maharashtra-private-ayush-2025-26.json';
import {mahaPrivateAyushData,parseMahaPrivateAyush,queryMahaPrivateAyush,MAHA_PRIVATE_AYUSH_QUOTAS} from '@/lib/maharashtra-private-ayush-ranks';
describe('Maharashtra private BAMS/BHMS retrospective source',()=>{
 it('reconciles exact source rows, paired and last-only scope counts',()=>{
  const d=mahaPrivateAyushData;
  expect(d.records).toHaveLength(1668);expect(d.collegeCodes).toBe(181);expect(d.reconciledNumericSlots).toBe(9412);
  expect([d.pairedRows,d.lastOnlyRows,d.pairedBlank,d.lastBlank]).toEqual([1487,181,323,905]);
  expect(d.records[0]).toEqual({page:7,sr:1,code:'3104',name:'YMT AC, NAVI MUMBAI',course:'B.A.M.S.',quota:'SC',firstAir:210173,lastAir:248757,firstMarks:400,lastMarks:381});
  expect(d.records.find(r=>r.code==='3104'&&r.quota==='NRI')).toMatchObject({firstAir:null,lastAir:856931,firstMarks:null,lastMarks:188});
  expect(d.records.find(r=>r.course==='B.A.M.S.'&&r.sr===126)?.name).toBe('KD SHENDGE AYU COL, OMERGA DHARASHIV');
 });
 it('all exact scopes and bounded pages partition 1668 records once',()=>{
  let total=0,blanks=0;
  for(const course of ['B.A.M.S.','B.H.M.S.'])for(const quota of MAHA_PRIVATE_AYUSH_QUOTAS){
   const q=queryMahaPrivateAyush({course,quota})!;
   total+=q.total;blanks+=q.blankRows;
   const keys=new Set<string>();
   for(let page=1;page<=q.totalPages;page++){
    const p=queryMahaPrivateAyush({course,quota,page:String(page)})!;
    expect(p.rows.length).toBeLessThanOrEqual(24);
    expect(p.rows.every(r=>r.course===course&&r.quota===quota&&(r.firstAir===null)===p.lastOnly)).toBe(true);
    for(const r of p.rows){expect(keys.has(r.code)).toBe(false);keys.add(r.code);}
   }
   expect(keys.size).toBe(q.total);
  }
  expect(total).toBe(1668);expect(blanks).toBe(1228);
  expect(queryMahaPrivateAyush({})?.totalPages).toBe(6);
  expect(queryMahaPrivateAyush({page:'6'})?.rows).toHaveLength(6);
  expect(queryMahaPrivateAyush({course:'B.H.M.S.',quota:'NRI',page:'3'})?.rows).toHaveLength(7);
  expect(queryMahaPrivateAyush({course:'B.A.M.S.',quota:'D1'})?.total).toBe(0);
 });
 it('rejects invalid aliases, repeated fields and nonexistent pages',()=>{
  for(const f of [{course:'BAMS'},{quota:'OBC-NCL'},{quota:['OPEN','SC']},{page:'0'},{page:'01'},{page:'7'},{page:['1','2']},{page:'1e2'}])expect(queryMahaPrivateAyush(f)).toBeNull();
 });
 it('fails closed if literal source or paired AIR/marks are changed',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...v}:r)});
  for(const v of [{...raw,metric:'NEET rank'},patch({firstAir:210174}),patch({lastMarks:380}),patch({firstAir:null}),patch({course:'B.H.M.S.'}),patch({name:'Other college'}),{...raw,source:'https://example.com/'}])expect(()=>parseMahaPrivateAyush(v)).toThrow();
 });
});
