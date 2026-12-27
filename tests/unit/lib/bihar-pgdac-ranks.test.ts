import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/bihar-pgdac-2026-ranks.json';
import {biharPgdacData,parseBiharPgdacEvidence,queryBiharPgdac} from '@/lib/bihar-pgdac-ranks';
describe('Bihar PGDAC exact historical aggregate evidence',()=>{
 it('has all four distinct official reports and reconciled published rows',()=>{
  const d=biharPgdacData;
  expect(d.metric).toBe('NEET rank (source columns)');
  expect(d.rounds.map(r=>r.records.length)).toEqual([14,9,13,4]);
  expect(d.rounds.map(r=>r.sourceRows*r.sourceColumns)).toEqual([140,90,117,36]);
  expect(new Set(d.rounds.flatMap(r=>r.records.map(v=>v.institute))).size).toBe(3);
  expect(new Set(d.rounds.flatMap(r=>r.records.map(v=>v.branch))).size).toBe(11);
  expect(d.rounds.map(r=>r.records.every(v=>v.seatType===null))).toEqual([false,false,true,true]);
  expect(d.rounds[0].records[0]).toMatchObject({row:1,openingNeetRank:4177,closingNeetRank:11398,seatType:'OPEN'});
  expect(d.rounds[3].records[0]).toMatchObject({row:1,openingNeetRank:16986,closingNeetRank:16986,seatType:null});
 });
 it('selects exact branches/categories/seat labels inside one report',()=>{
  const q=queryBiharPgdac({round:'round1',branch:'PROSTHODONTICS CROWN AND BRIDGE',category:'UR',seatType:'FEMALE'});
  expect(q?.records).toEqual([{row:14,institute:'P.D.C. PATNA',branch:'PROSTHODONTICS CROWN AND BRIDGE',category:'UR',seatType:'FEMALE',openingNeetRank:502,closingNeetRank:502}]);
  expect(queryBiharPgdac({round:'round1',branch:'ORAL & MAXILLOFICIAL SURGERY',category:'SC'})?.records).toEqual([]);
  expect(queryBiharPgdac({round:'round3',branch:'ORAL MEDICINE & RADIOLOGY'})?.records).toHaveLength(2);
 });
 it('rejects absent seat column, guessed aliases and repeated values',()=>{
  for(const input of [{round:'Round 1'},{round:['round1','round2']},{round:'round3',seatType:''},{round:'stray',seatType:'OPEN'},{branch:'ORAL & MAXILLOFACIAL SURGERY'},{category:'OBC'},{seatType:['OPEN','FEMALE']}])expect(queryBiharPgdac(input)).toBeNull();
 });
 it('fails closed on tampered source, metric, row, or omitted seat field',()=>{
  const changed=(patch:Record<string,unknown>)=>({...raw,rounds:raw.rounds.map((r,i)=>i===0?{...r,records:r.records.map((v,j)=>j===0?{...v,...patch}:v)}:r)});
  for(const v of [{...raw,metric:'AIR'},changed({openingNeetRank:4178}),changed({seatType:null}),changed({branch:'Changed'}),{...raw,rounds:raw.rounds.slice(1)}])expect(()=>parseBiharPgdacEvidence(v)).toThrow();
 });
});
