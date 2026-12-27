import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/bihar-ugmac-ayush-2026-ranks.json';
import {biharAyushData,parseBiharAyushEvidence,queryBiharAyush} from '@/lib/bihar-ugmac-ayush-ranks';
describe('Bihar UGMAC AYUSH exact historical aggregate evidence',()=>{
 it('preserves every round and all 193 records with nine page coordinates',()=>{
  const d=biharAyushData;
  expect(d.metric).toBe('NEET rank (source columns)');
  expect(d.rounds.map(r=>r.records.length)).toEqual([57,55,47,15,12,7]);
  expect(d.rounds.map(r=>r.sourcePages)).toEqual([2,2,2,1,1,1]);
  expect(new Set(d.rounds.flatMap(r=>r.records.map(v=>v.institute))).size).toBe(23);
  expect(d.rounds[0].records[0]).toMatchObject({page:1,row:1,openingNeetRank:414381,closingNeetRank:1184438,seatType:'OPEN'});
  expect(d.rounds[5].records[0]).toMatchObject({page:1,row:1,openingNeetRank:947139,closingNeetRank:947139,seatType:'OPEN SEAT'});
 });
 it('exact scopes partition every report without cross-round or label conflation',()=>{
  for(const s of biharAyushData.rounds){
   const keys=new Map(s.records.map(r=>[JSON.stringify([r.course,r.category,r.seatType]),{round:s.key,course:r.course,category:r.category,seatType:r.seatType}]));
   let total=0;
   for(const f of keys.values()){
    const q=queryBiharAyush(f)!;
    expect(q.report.key).toBe(s.key);
    expect(q.records.every(r=>r.course===f.course&&r.category===f.category&&r.seatType===f.seatType)).toBe(true);
    total+=q.records.length;
   }
   expect(total).toBe(s.sourceRows);
  }
  expect(queryBiharAyush({round:'round1',course:'B.A.M.S.',category:'UR',seatType:'OPEN'})?.records[0]?.openingNeetRank).toBe(414381);
  expect(queryBiharAyush({round:'round3',course:'B.A.M.S.',category:'UR',seatType:'OPEN SEAT'})?.records[0]?.openingNeetRank).toBe(223517);
 });
 it('rejects incompatible seat aliases, course aliases and repeated filters',()=>{
  for(const input of [{round:'Round 1'},{round:['round1','round2']},{round:'round1',seatType:'OPEN SEAT'},{round:'round3',seatType:'OPEN'},{course:'BAMS'},{category:'OBC'},{seatType:['OPEN','FEMALE']}])expect(queryBiharAyush(input)).toBeNull();
 });
 it('fails closed on source digest, changed scope, numbers or coordinates',()=>{
  const changed=(patch:Record<string,unknown>)=>({...raw,rounds:raw.rounds.map((r,i)=>i===0?{...r,records:r.records.map((v,j)=>j===0?{...v,...patch}:v)}:r)});
  for(const v of [{...raw,metric:'AIR'},changed({openingNeetRank:414382}),changed({seatType:'OPEN SEAT'}),changed({course:'BAMS'}),changed({page:3}),{...raw,rounds:raw.rounds.slice(1)}])expect(()=>parseBiharAyushEvidence(v)).toThrow();
 });
});
