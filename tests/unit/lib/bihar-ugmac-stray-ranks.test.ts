import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/bihar-ugmac-2026-stray-ranks.json';
import {biharUgmacStrayData,parseBiharUgmacStrayEvidence,queryBiharUgmacStray} from '@/lib/bihar-ugmac-stray-ranks';
describe('Bihar UGMAC exact late-round historical aggregate reports',()=>{
 it('preserves all 120 records, literal metric, exact medical and other course totals',()=>{
  const d=biharUgmacStrayData;
  expect(d.metric).toBe('NEET rank (source columns)');
  expect(d.rounds.map(r=>r.records.length)).toEqual([63,36,21]);
  expect(d.rounds.map(r=>r.sourcePages)).toEqual([2,1,1]);
  const rows=d.rounds.flatMap(r=>r.records);
  expect(new Set(rows.map(r=>r.institute)).size).toBe(38);
  expect(rows.filter(r=>r.course==='M.B.B.S.'||r.course==='B.D.S.')).toHaveLength(75);
  expect(rows.filter(r=>r.course!=='M.B.B.S.'&&r.course!=='B.D.S.')).toHaveLength(45);
  expect(rows[0]).toMatchObject({page:1,row:1,course:'M.B.B.S.',seatType:'General',category:'DQ',openingNeetRank:842992,closingNeetRank:1167349});
 });
 it('partitions all rows by separately selected round/course/category/seat',()=>{
  let total=0;
  for(const s of biharUgmacStrayData.rounds){
   const keys=new Map(s.records.map(r=>[JSON.stringify([r.course,r.category,r.seatType]),{round:s.key,course:r.course,category:r.category,seatType:r.seatType}]));
   for(const f of keys.values()){
    const q=queryBiharUgmacStray(f)!;
    expect(q.report.key).toBe(s.key);expect(q.records.every(r=>r.course===f.course&&r.category===f.category&&r.seatType===f.seatType)).toBe(true);
    total+=q.records.length;
   }
  }
  expect(total).toBe(120);
  expect(queryBiharUgmacStray({})?.records).toHaveLength(38);
  expect(queryBiharUgmacStray({round:'special2',course:'B.F.Sc.'})?.records).toHaveLength(6);
 });
 it('rejects invented aliases and unavailable round/course filters',()=>{
  for(const input of [{round:'round4'},{round:['stray','special']},{round:'special2',course:'B.D.S.'},{course:'MBBS'},{category:'MUSLIM MINORITY'},{seatType:'OPEN'},{seatType:['General','Female']}])expect(queryBiharUgmacStray(input)).toBeNull();
 });
 it('fails closed on tampered fields, source, course totals or rank values',()=>{
  const changed=(patch:Record<string,unknown>)=>({...raw,rounds:raw.rounds.map((r,i)=>i===0?{...r,records:r.records.map((v,j)=>j===0?{...v,...patch}:v)}:r)});
  for(const v of [{...raw,metric:'AIR'},changed({openingNeetRank:842993}),changed({course:'B.D.S.'}),changed({seatType:'OPEN'}),changed({page:3}),{...raw,rounds:raw.rounds.slice(1)}])expect(()=>parseBiharUgmacStrayEvidence(v)).toThrow();
 });
});
