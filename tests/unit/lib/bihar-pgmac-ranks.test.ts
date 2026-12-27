import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/bihar-pgmac-2026-round1-ranks.json';
import {biharPgmacData,parseBiharPgmacRanks,parseBiharPgmacFilters,queryBiharPgmacRows,BIHAR_PGMAC_DEFAULT,BIHAR_PGMAC_TYPES,BIHAR_PGMAC_BRANCHES,BIHAR_PGMAC_COURSE_CODES,BIHAR_PGMAC_SEAT_TYPES} from '@/lib/bihar-pgmac-ranks';
describe('Bihar postgraduate PGMAC 2026 published historical NEET ranks',()=>{
 it('reconciles all aggregate source records and exact literal fields',()=>{
  const d=biharPgmacData;
  expect(d.metric).toBe('NEET rank (source columns)');expect(d.records).toHaveLength(487);
  expect(new Set(d.records.map(r=>r.institute)).size).toBe(39);
  expect(new Set(d.records.map(r=>r.branch)).size).toBe(30);
  for(const counts of [d.courseTypeRows,d.courseCodeRows,d.seatTypeRows])expect(Object.values(counts).reduce((a,b)=>a+b,0)).toBe(487);
  expect(d.records[0]).toMatchObject({courseType:'DEGREE',institute:'A.N.M.M.C. GAYA',branch:'Anaesthesiology',courseCode:'BC',seatType:'OPEN SEAT',openingNeetRank:19740,closingNeetRank:19740,page:1,row:1});
  expect(Object.keys(d.records[0])).not.toContain('openingAir');
  expect(d.records.filter(r=>r.courseCode==='MUSLUM MINORITY')).toHaveLength(19);
 });
 it('all exact observed scopes return their records once, max14 and no degree/seat conflation',()=>{
  const keys=new Map(biharPgmacData.records.map(r=>[JSON.stringify([r.courseType,r.branch,r.courseCode,r.seatType]),{courseType:r.courseType,branch:r.branch,courseCode:r.courseCode,seatType:r.seatType}]));
  expect(keys.size).toBe(223);let total=0;
  for(const f of keys.values()){
   const rows=queryBiharPgmacRows(biharPgmacData.records,f);total+=rows.length;
   expect(rows.length).toBeLessThanOrEqual(14);
   expect(rows.every(r=>r.courseType===f.courseType&&r.branch===f.branch&&r.courseCode===f.courseCode&&r.seatType===f.seatType)).toBe(true);
  }
  expect(total).toBe(487);
  expect(queryBiharPgmacRows(biharPgmacData.records,BIHAR_PGMAC_DEFAULT)).toHaveLength(14);
  expect(queryBiharPgmacRows(biharPgmacData.records,{courseType:'DNB DEGREE',branch:'General Medicine',courseCode:'BC',seatType:'OPEN SEAT'})).toMatchObject([{institute:'A.N.M.M.C. GAYA',openingNeetRank:74201,closingNeetRank:74201}]);
  expect(queryBiharPgmacRows(biharPgmacData.records,{courseType:'DIPLOMA REMOTE',branch:'D.M.R.D.',courseCode:'EBC',seatType:'OPEN SEAT'})).toHaveLength(1);
 });
 it('fails closed if source metric, rank, literal scope, or duplicate coordinates change',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const invalid of [change({openingNeetRank:19741}),change({closingNeetRank:19741}),change({institute:'Different institution'}),change({branch:'General Medicine'}),change({courseType:'DNB DEGREE'}),change({courseCode:'UR'}),change({seatType:'FEMALE SEAT'}),{...raw,metric:'AIR'},{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseBiharPgmacRanks(invalid)).toThrow();
 });
 it('allows only literal source values and rejects inferred aliases/repeated filters',()=>{
  expect(parseBiharPgmacFilters({})).toEqual(BIHAR_PGMAC_DEFAULT);
  expect(BIHAR_PGMAC_TYPES).toHaveLength(5);expect(BIHAR_PGMAC_BRANCHES).toHaveLength(30);
  expect(BIHAR_PGMAC_COURSE_CODES).toHaveLength(11);expect(BIHAR_PGMAC_SEAT_TYPES).toHaveLength(2);
  for(const invalid of [{courseType:'MD'},{branch:'Obstetrics & Gynaecology'},{courseCode:'MUSLIM MINORITY'},{courseCode:'MM'},{courseCode:['UR','SC']},{seatType:'General'}])expect(parseBiharPgmacFilters(invalid)).toBeNull();
 });
});
