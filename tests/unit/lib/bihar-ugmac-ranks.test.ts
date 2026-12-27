import {describe,it,expect} from 'vitest';
import {biharUgmacData,parseBiharUgmacRanks} from '@/lib/bihar-ugmac-ranks';
import {BIHAR_UGMAC_DEFAULT,BIHAR_UGMAC_COURSES,BIHAR_UGMAC_SEAT_TYPES,BIHAR_UGMAC_CATEGORIES,parseBiharUgmacFilters,queryBiharUgmacRows,parseBiharUgmacAir,biharUgmacRelation} from '@/lib/bihar-ugmac-rank-filters';
import raw from '../../../data/verified/bihar-ugmac-2026-round1-ranks.json';
describe('Bihar UGMAC historical First Round AIR source',()=>{
 it('reconciles all source course rows, only MBBS/BDS and exact literal example',()=>{
  const d=biharUgmacData;
  expect(Object.values(d.courseRows).reduce((a,b)=>a+b,0)).toBe(225);
  expect(d.includedRows+d.excludedOtherCourseRows).toBe(225);
  expect(new Set(d.records.map(r=>r.institute)).size).toBe(30);
  expect(d.records).toHaveLength(195);
  expect(d.records[0]).toMatchObject({institute:'A.N.M.M.C. GAYA',course:'M.B.B.S.',seatType:'Female',category:'ST',openingAir:92320,closingAir:92320,page:1,row:1});
  expect(d.records.every(r=>['M.B.B.S.','B.D.S.'].includes(r.course)&&r.openingAir<=r.closingAir)).toBe(true);
 });
 it('returns every exact scoped row once with maximum payload of 24, no seat/category merging',()=>{
  let all=0;
  for(const course of BIHAR_UGMAC_COURSES)for(const seatType of BIHAR_UGMAC_SEAT_TYPES)for(const category of BIHAR_UGMAC_CATEGORIES){
   const rows=queryBiharUgmacRows(biharUgmacData.records,{course,seatType,category});
   all+=rows.length;expect(rows.length).toBeLessThanOrEqual(24);
   expect(rows.every(r=>r.course===course&&r.seatType===seatType&&r.category===category)).toBe(true);
  }
  expect(all).toBe(195);
 });
 it('rejects altered AIR values, names, source, reversed ranges and repeated coordinates',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const invalid of [change({openingAir:92321}),change({closingAir:92321}),change({institute:'Different college'}),change({seatType:'General'}),change({category:'SC'}),change({openingAir:100000,closingAir:1}),{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseBiharUgmacRanks(invalid)).toThrow();
 });
 it('rejects repeated, unknown, wrong-course and state-rank category filters',()=>{
  expect(parseBiharUgmacFilters({})).toEqual(BIHAR_UGMAC_DEFAULT);
  for(const f of [{course:'B.V.Sc. & A.H.'},{course:['M.B.B.S.','B.D.S.']},{category:'OBC'},{category:'WARD-QUOTA'},{seatType:'All'},{seatType:['General','Female']}])expect(parseBiharUgmacFilters(f)).toBeNull();
 });
 it('only accepts whole AIR strings and uses exact inclusive boundaries',()=>{
  for(const raw of ['1e3','1,000','100.2','0','0001',' 100','3000001','1'.repeat(100)])expect(parseBiharUgmacAir(raw)).toBeNull();
  expect(parseBiharUgmacAir('92320')).toBe(92320);
  const range={openingAir:12000,closingAir:15000};
  expect(biharUgmacRelation(11999,range)).toBe('earlier');
  expect(biharUgmacRelation(12000,range)).toBe('within');
  expect(biharUgmacRelation(15000,range)).toBe('within');
  expect(biharUgmacRelation(15001,range)).toBe('later');
 });
});
