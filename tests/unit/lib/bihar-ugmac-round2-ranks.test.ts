import {describe,it,expect} from 'vitest';
import {biharUgmacR2Data,parseBiharUgmacR2Ranks,parseBiharUgmacR2Filters,queryBiharUgmacR2Rows,biharUgmacR2Href,BIHAR_UGMAC_R2_DEFAULT,BIHAR_UGMAC_R2_COURSES,BIHAR_UGMAC_R2_SEAT_TYPES,BIHAR_UGMAC_R2_CATEGORIES} from '@/lib/bihar-ugmac-round2-ranks';
import raw from '../../../data/verified/bihar-ugmac-2026-round2-ranks.json';
describe('separate official Bihar UGMAC Round 2 NEET rank reference',()=>{
 it('preserves printed metric, category codes and exact full source counts',()=>{
  const d=biharUgmacR2Data;
  expect(d.metric).toBe('NEET rank (source columns)');
  expect(Object.values(d.courseRows).reduce((a,b)=>a+b,0)).toBe(244);
  expect(d.includedRows+d.excludedOtherCourseRows).toBe(244);
  expect(d.records).toHaveLength(216);
  expect(new Set(d.records.map(r=>r.institute)).size).toBe(35);
  expect(d.records[0]).toMatchObject({institute:'A.N.M.M.C. GAYA',course:'M.B.B.S.',seatType:'General',category:'BC',openingNeetRank:13332,closingNeetRank:15285,page:1,row:1});
  expect(d.records.some(r=>r.category==='MM')).toBe(true);expect(d.records.some(r=>r.category==='SM')).toBe(true);
  expect(Object.keys(d.records[0])).not.toContain('openingAir');
 });
 it('covers every exact pair once with max24 server page, 27 record scope split correctly',()=>{
  let total=0;
  for(const course of BIHAR_UGMAC_R2_COURSES)for(const seatType of BIHAR_UGMAC_R2_SEAT_TYPES)for(const category of BIHAR_UGMAC_R2_CATEGORIES){
   const scope={course,seatType,category},first=queryBiharUgmacR2Rows(biharUgmacR2Data.records,scope,1);
   const pages=Array.from({length:first.pageCount},(_,i)=>queryBiharUgmacR2Rows(biharUgmacR2Data.records,scope,i+1));
   expect(pages.every(p=>p.rows.length<=24)).toBe(true);
   const rows=pages.flatMap(p=>p.rows);expect(rows).toHaveLength(first.total);total+=rows.length;
   expect(rows.every(r=>r.course===course&&r.seatType===seatType&&r.category===category)).toBe(true);
  }
  expect(total).toBe(216);
  const defaultPage=queryBiharUgmacR2Rows(biharUgmacR2Data.records,BIHAR_UGMAC_R2_DEFAULT,1);
  expect(defaultPage.total).toBe(27);expect(defaultPage.rows).toHaveLength(24);expect(queryBiharUgmacR2Rows(biharUgmacR2Data.records,BIHAR_UGMAC_R2_DEFAULT,2).rows).toHaveLength(3);
 });
 it('rejects metric relabelling, source/rank/identity tampering and duplicate source coordinates',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const invalid of [change({openingNeetRank:13333}),change({closingNeetRank:15286}),change({institute:'Different college'}),change({seatType:'Female'}),change({category:'MM'}),change({openingNeetRank:20000,closingNeetRank:100}),{...raw,metric:'AIR'},{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseBiharUgmacR2Ranks(invalid)).toThrow();
 });
 it('rejects R1 aliases and invalid/repeated filters rather than widen',()=>{
  expect(parseBiharUgmacR2Filters({})).toEqual({...BIHAR_UGMAC_R2_DEFAULT,page:1});
  for(const f of [{category:'MUSLIM-MINORITY'},{category:'SIKH-MINORITY'},{category:['MM','SM']},{course:'B.F.Sc.'},{seatType:'all'},{seatType:['General','Female']},{page:'0'},{page:'1e2'}])expect(parseBiharUgmacR2Filters(f)).toBeNull();
  expect(biharUgmacR2Href(BIHAR_UGMAC_R2_DEFAULT,2)).toBe('/bihar-ugmac-round2-historical-ranks?course=M.B.B.S.&seatType=General&category=UR&page=2');
 });
});
