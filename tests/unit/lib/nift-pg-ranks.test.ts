import {describe,it,expect} from 'vitest';
import {niftPgData,parseNiftPgRanks} from '@/lib/nift-pg-ranks';
import {filterNiftPgRows,DEFAULT_NIFT_PG_FILTERS,niftPgOptions,packNiftPgRows,unpackNiftPgRows} from '@/lib/nift-pg-filters';
describe('NIFT PG official Common Merit Ranks',()=>{
 it('preserves all 231 regular round pairs, 18 campuses and exact transport',()=>{
  expect(niftPgData.records).toHaveLength(231);expect(niftPgOptions(niftPgData.records,'campus')).toHaveLength(18);
  expect(niftPgData.records.filter(r=>r.round==='Round 1')).toHaveLength(130);expect(niftPgData.records.filter(r=>r.round==='Round 2')).toHaveLength(73);expect(niftPgData.records.filter(r=>r.round==='Round 3')).toHaveLength(28);
  expect(unpackNiftPgRows(packNiftPgRows(niftPgData.records))).toEqual(niftPgData.records);
 });
 it('keeps rounds and regional quota rank pairs distinct',()=>{
  const f={...DEFAULT_NIFT_PG_FILTERS,campus:'NIFT Kannur',programme:'Master of Design'};
  expect(filterNiftPgRows(niftPgData.records,f)[0]).toMatchObject({sourceSerial:129,openingRankRaw:'67',closingRankRaw:'165'});
  expect(filterNiftPgRows(niftPgData.records,{...f,quota:'Kerala Quota'})[0]).toMatchObject({sourceSerial:2,openingRankRaw:'201',closingRankRaw:'295'});
  expect(filterNiftPgRows(niftPgData.records,{...f,round:'Round 3'})[0]).toMatchObject({sourceSerial:214,openingRankRaw:'232',closingRankRaw:'232'});
  expect(niftPgOptions(niftPgData.records,'programme')).toContain('Master of Design-NRI Sponsored');
 });
 it('rejects modified labels, rank values, special rounds and duplicate rows',()=>{
  for(const change of [(d:typeof niftPgData)=>{d.records[0].quota='Other';},(d:typeof niftPgData)=>{d.records[0].openingRankRaw='1';},(d:typeof niftPgData)=>{Object.assign(d.records[0],{round:'SPOT Round'});},(d:typeof niftPgData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(niftPgData);change(d);expect(()=>parseNiftPgRanks(d)).toThrow();}
 });
});
