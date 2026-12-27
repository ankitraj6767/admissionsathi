import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/bihar-pgmac-2026-round2-ranks.json';
import {biharPgmacR2Data,parseBiharPgmacR2Ranks,parseBiharPgmacR2Filters,queryBiharPgmacR2Rows,BIHAR_PGMAC_R2_DEFAULT,BIHAR_PGMAC_R2_TYPES,BIHAR_PGMAC_R2_BRANCHES,BIHAR_PGMAC_R2_CATEGORIES,BIHAR_PGMAC_R2_SEAT_TYPES} from '@/lib/bihar-pgmac-round2-ranks';
describe('Bihar postgraduate PGMAC 2026 published historical NEET ranks',()=>{
 it('reconciles all aggregate source records and exact literal fields',()=>{
  const d=biharPgmacR2Data;
  expect(d.metric).toBe('NEET rank (source columns)');expect(d.records).toHaveLength(421);
  expect(new Set(d.records.map(r=>r.institute)).size).toBe(39);
  expect(new Set(d.records.map(r=>r.branch)).size).toBe(29);
  for(const counts of [d.courseTypeRows,d.categoryRows,d.seatTypeRows])expect(Object.values(counts).reduce((a,b)=>a+b,0)).toBe(421);
  expect(d.records[0]).toMatchObject({courseType:'DEGREE',institute:'A.N.M.M.C. GAYA',branch:'Anaesthesiology',category:'BC',seatType:'OPEN SEAT',openingNeetRank:26953,closingNeetRank:29304,page:1,row:1});
  expect(Object.keys(d.records[0])).not.toContain('openingAir');
  expect(d.records.filter(r=>r.category==='MM')).toHaveLength(9);
  expect(d.records.filter(r=>r.category==='SM')).toHaveLength(5);
  expect(d.records.filter(r=>r.row===1).map(r=>r.page)).toEqual([1,2,3,4,5,6]);
 });
 it('all exact observed scopes return their records once, max14 and no degree/seat conflation',()=>{
  const keys=new Map(biharPgmacR2Data.records.map(r=>[JSON.stringify([r.courseType,r.branch,r.category,r.seatType]),{courseType:r.courseType,branch:r.branch,category:r.category,seatType:r.seatType}]));
  expect(keys.size).toBe(192);let total=0;
  for(const f of keys.values()){
   const rows=queryBiharPgmacR2Rows(biharPgmacR2Data.records,f);total+=rows.length;
   expect(rows.length).toBeLessThanOrEqual(14);
   expect(rows.every(r=>r.courseType===f.courseType&&r.branch===f.branch&&r.category===f.category&&r.seatType===f.seatType)).toBe(true);
  }
  expect(total).toBe(421);
  expect(queryBiharPgmacR2Rows(biharPgmacR2Data.records,BIHAR_PGMAC_R2_DEFAULT)).toHaveLength(13);
  expect(queryBiharPgmacR2Rows(biharPgmacR2Data.records,{courseType:'DNB DEGREE',branch:'General Medicine',category:'BC',seatType:'OPEN SEAT'})).toMatchObject([{institute:'A.N.M.M.C. GAYA',openingNeetRank:74201,closingNeetRank:74201}]);
 });
 it('fails closed if source metric, rank, literal scope, or duplicate coordinates change',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const invalid of [change({openingNeetRank:26954}),change({closingNeetRank:29305}),change({institute:'Different institution'}),change({branch:'General Medicine'}),change({courseType:'DNB DEGREE'}),change({category:'UR'}),change({seatType:'FEMALE SEAT'}),{...raw,metric:'AIR'},{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseBiharPgmacR2Ranks(invalid)).toThrow();
 });
 it('allows only literal source values and rejects inferred aliases/repeated filters',()=>{
  expect(parseBiharPgmacR2Filters({})).toEqual(BIHAR_PGMAC_R2_DEFAULT);
  expect(BIHAR_PGMAC_R2_TYPES).toHaveLength(4);expect(BIHAR_PGMAC_R2_BRANCHES).toHaveLength(29);
  expect(BIHAR_PGMAC_R2_CATEGORIES).toHaveLength(9);expect(BIHAR_PGMAC_R2_SEAT_TYPES).toHaveLength(2);
  for(const invalid of [{courseType:'MD'},{branch:'Obstetrics & Gynaecology'},{category:'MUSLIM MINORITY'},{category:'MUSLUM MINORITY'},{category:['UR','SC']},{courseCode:'MM'},{category:'MM',courseCode:'UR'},{seatType:'General'}])expect(parseBiharPgmacR2Filters(invalid)).toBeNull();
 });
});
