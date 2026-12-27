import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/bihar-pgmac-ayush-2026-ranks.json';
import {biharPgAyushData,parseBiharPgAyushEvidence,queryBiharPgAyush} from '@/lib/bihar-pgmac-ayush-ranks';
describe('Bihar PGMAC AYUSH exact historical aggregate evidence',()=>{
 it('preserves every reviewed report, all coordinates and fractional source string',()=>{
  const d=biharPgAyushData;
  expect(d.metric).toBe('AIAPGET rank (source columns)');
  expect(d.rounds.map(r=>r.records.length)).toEqual([93,38,4]);
  expect(d.rounds.map(r=>r.sourceRows*r.sourceColumns)).toEqual([1116,456,44]);
  expect(new Set(d.rounds.flatMap(r=>r.records.map(v=>v.institute))).size).toBe(5);
  expect(new Set(d.rounds.flatMap(r=>r.records.map(v=>v.branch))).size).toBe(28);
  expect(d.rounds[0].records[0]).toMatchObject({page:1,row:1,course:'AYURVEDA',openingAiapgetRank:'4512',closingAiapgetRank:'4512',seatType:'FEMALE SEAT'});
  expect(d.rounds[2].records[0]).toMatchObject({page:1,row:1,course:null,openingAiapgetRank:'5234.5',closingAiapgetRank:'5234.5',seatType:'OPEN'});
 });
 it('exact round scope partitions records without merging discipline/course type/branch/category/seat',()=>{
  for(const s of biharPgAyushData.rounds){
   const keys=new Map(s.records.map(r=>[JSON.stringify([r.course,r.branch,r.category,r.courseType,r.seatType]),{round:s.key,...(r.course!==null?{course:r.course}:{}),branch:r.branch,category:r.category,courseType:r.courseType,seatType:r.seatType}]));
   let total=0;
   for(const f of keys.values()){
    const q=queryBiharPgAyush(f)!;
    expect(q.report.key).toBe(s.key);
    expect(q.records.every(r=>r.course===(f.course??null)&&r.branch===f.branch&&r.category===f.category&&r.courseType===f.courseType&&r.seatType===f.seatType)).toBe(true);
    total+=q.records.length;
   }
   expect(total).toBe(s.sourceRows);
  }
 });
 it('rejects unsupported round1, course inference and aliases',()=>{
  for(const input of [{round:'round1'},{round:['round2','round3']},{round:'stray1',course:''},{round:'stray1',course:'AYURVEDA'},{round:'round2',seatType:'OPEN'},{round:'stray1',seatType:'OPEN SEAT'},{course:'HOMOEOPATHY'},{courseType:'Government'},{category:['UR','SC']}])expect(queryBiharPgAyush(input)).toBeNull();
 });
 it('fails closed on changed source/metric, rank formatting/rounding, and missing discipline tampering',()=>{
  const changed=(patch:Record<string,unknown>)=>({...raw,rounds:raw.rounds.map((r,i)=>i===2?{...r,records:r.records.map((v,j)=>j===0?{...v,...patch}:v)}:r)});
  for(const v of [{...raw,metric:'AIR'},changed({openingAiapgetRank:'5234'}),changed({openingAiapgetRank:5234.5}),changed({course:'AYURVEDA'}),changed({seatType:'OPEN SEAT'}),changed({page:2}),{...raw,rounds:raw.rounds.slice(1)}])expect(()=>parseBiharPgAyushEvidence(v)).toThrow();
 });
});
