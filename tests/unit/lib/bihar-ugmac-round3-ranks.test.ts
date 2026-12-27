import {describe,it,expect} from 'vitest';
import {biharUgmacR3Data,parseBiharUgmacR3Ranks,parseBiharUgmacR3Filters,queryBiharUgmacR3Rows,biharUgmacR3Href,BIHAR_UGMAC_R3_DEFAULT,BIHAR_UGMAC_R3_COURSES,BIHAR_UGMAC_R3_SEAT_TYPES,BIHAR_UGMAC_R3_CATEGORIES} from '@/lib/bihar-ugmac-round3-ranks';
import raw from '../../../data/verified/bihar-ugmac-2026-round3-ranks.json';
describe('separate official Bihar UGMAC Round 3 NEET rank reference',()=>{
 it('preserves printed metric, category codes and exact full source counts',()=>{
  const d=biharUgmacR3Data;
  expect(d.metric).toBe('NEET rank (source columns)');
  expect(Object.values(d.courseRows).reduce((a,b)=>a+b,0)).toBe(232);
  expect(d.includedRows+d.excludedOtherCourseRows).toBe(232);
  expect(d.records).toHaveLength(205);
  expect(new Set(d.records.map(r=>r.institute)).size).toBe(35);
  expect(d.records[0]).toMatchObject({institute:'A.N.M.M.C. GAYA',course:'M.B.B.S.',seatType:'General',category:'BC',openingNeetRank:15020,closingNeetRank:18591,page:1,row:1});
  expect(d.records.some(r=>r.category==='MM')).toBe(true);expect(d.records.some(r=>r.category==='SM')).toBe(true);
  expect(Object.keys(d.records[0])).not.toContain('openingAir');
 });
 it('covers every exact pair once with max24 server page, 25 record scope split correctly',()=>{
  let total=0;
  for(const course of BIHAR_UGMAC_R3_COURSES)for(const seatType of BIHAR_UGMAC_R3_SEAT_TYPES)for(const category of BIHAR_UGMAC_R3_CATEGORIES){
   const scope={course,seatType,category},first=queryBiharUgmacR3Rows(biharUgmacR3Data.records,scope,1);
   const pages=Array.from({length:first.pageCount},(_,i)=>queryBiharUgmacR3Rows(biharUgmacR3Data.records,scope,i+1));
   expect(pages.every(p=>p.rows.length<=24)).toBe(true);
   const rows=pages.flatMap(p=>p.rows);expect(rows).toHaveLength(first.total);total+=rows.length;
   expect(rows.every(r=>r.course===course&&r.seatType===seatType&&r.category===category)).toBe(true);
  }
  expect(total).toBe(205);
  const defaultPage=queryBiharUgmacR3Rows(biharUgmacR3Data.records,BIHAR_UGMAC_R3_DEFAULT,1);
  expect(defaultPage.total).toBe(25);expect(defaultPage.rows).toHaveLength(24);expect(queryBiharUgmacR3Rows(biharUgmacR3Data.records,BIHAR_UGMAC_R3_DEFAULT,2).rows).toHaveLength(1);
 });
 it('rejects metric relabelling, source/rank/identity tampering and duplicate source coordinates',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const invalid of [change({openingNeetRank:15021}),change({closingNeetRank:18592}),change({institute:'Different college'}),change({seatType:'Female'}),change({category:'MM'}),change({openingNeetRank:20000,closingNeetRank:100}),{...raw,metric:'AIR'},{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseBiharUgmacR3Ranks(invalid)).toThrow();
 });
 it('rejects R1 aliases and invalid/repeated filters rather than widen',()=>{
  expect(parseBiharUgmacR3Filters({})).toEqual({...BIHAR_UGMAC_R3_DEFAULT,page:1});
  for(const f of [{category:'MUSLIM-MINORITY'},{category:'SIKH-MINORITY'},{category:['MM','SM']},{course:'B.F.Sc.'},{seatType:'all'},{seatType:['General','Female']},{page:'0'},{page:'1e2'}])expect(parseBiharUgmacR3Filters(f)).toBeNull();
  expect(biharUgmacR3Href(BIHAR_UGMAC_R3_DEFAULT,2)).toBe('/bihar-ugmac-round3-historical-ranks?course=M.B.B.S.&seatType=General&category=UR&page=2');
 });
});
