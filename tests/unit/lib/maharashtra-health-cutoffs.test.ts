import {describe,it,expect} from 'vitest';
import {maharashtraHealthData,parseMaharashtraHealthCutoffs} from '@/lib/maharashtra-health-cutoffs';
import {filterMaharashtraHealthRows,DEFAULT_MAHARASHTRA_HEALTH_FILTERS,packMaharashtraHealthRows,unpackMaharashtraHealthRows} from '@/lib/maharashtra-health-filters';
describe('Maharashtra official health-science retrospective aggregate evidence',()=>{
 it('preserves all 220 first/last AIR and marks quota records across 22 college/course labels',()=>{
  expect(maharashtraHealthData.records).toHaveLength(220);expect(new Set(maharashtraHealthData.records.map(r=>r.course+'|'+r.collegeCode)).size).toBe(22);
  expect(maharashtraHealthData.records.filter(r=>r.course==='M.B.B.S.')).toHaveLength(120);expect(maharashtraHealthData.records.filter(r=>r.course==='B.D.S.')).toHaveLength(50);expect(maharashtraHealthData.records.filter(r=>r.course==='B.A.M.S.')).toHaveLength(50);
  expect(unpackMaharashtraHealthRows(packMaharashtraHealthRows(maharashtraHealthData.records))).toEqual(maharashtraHealthData.records);
 });
 it('keeps source college, quota, first/last AIR and marks separate',()=>{
  const f={...DEFAULT_MAHARASHTRA_HEALTH_FILTERS,college:'01101'};
  expect(filterMaharashtraHealthRows(maharashtraHealthData.records,f)[0]).toMatchObject({id:'1:1:OPEN',firstAirRaw:'2767',lastAirRaw:'9622',firstMarksRaw:'585',lastMarksRaw:'556',firstColumn:19,lastColumn:20});
  expect(filterMaharashtraHealthRows(maharashtraHealthData.records,{...f,course:'B.D.S.',college:'02101'})[0]).toMatchObject({id:'4:1:OPEN',firstAirRaw:'50160',lastAirRaw:'75034',firstMarksRaw:'502',lastMarksRaw:'482'});
  expect(filterMaharashtraHealthRows(maharashtraHealthData.records,{...f,course:'B.A.M.S.',college:'3101'})[0]).toMatchObject({id:'6:1:OPEN',firstAirRaw:'50542',lastAirRaw:'88735',firstMarksRaw:'501',lastMarksRaw:'472'});
 });
 it('rejects altered first or last value, metric, course, quota or duplicate',()=>{
  for(const change of [(d:typeof maharashtraHealthData)=>{d.records[0].firstAirRaw='1';},(d:typeof maharashtraHealthData)=>{d.records[0].lastMarksRaw='1';},(d:typeof maharashtraHealthData)=>{d.records[0].category='OPEN';},(d:typeof maharashtraHealthData)=>{d.records[0].course='B.A.M.S.';},(d:typeof maharashtraHealthData)=>{Object.assign(d,{metricA:'State Rank'});},(d:typeof maharashtraHealthData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(maharashtraHealthData);change(d);expect(()=>parseMaharashtraHealthCutoffs(d)).toThrow();}
 });
});
