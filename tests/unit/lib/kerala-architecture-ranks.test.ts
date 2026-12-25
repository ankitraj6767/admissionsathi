import {describe,it,expect} from 'vitest';
import {keralaArchitectureData,parseKeralaArchitectureRanks} from '@/lib/kerala-architecture-ranks';
import {filterKeralaArchitectureRows,DEFAULT_KERALA_ARCHITECTURE_FILTERS,packKeralaArchitectureRows,unpackKeralaArchitectureRows} from '@/lib/kerala-architecture-filters';
describe('Official Kerala CEE architecture last-rank evidence',()=>{
 it('preserves all 307 exact rank values with separately scoped first and provisional second-phase documents',()=>{
  expect(keralaArchitectureData.records).toHaveLength(307);expect(new Set(keralaArchitectureData.records.map(r=>r.collegeCode)).size).toBe(26);
  expect(keralaArchitectureData.records.filter(r=>r.phase===1)).toHaveLength(166);expect(keralaArchitectureData.records.filter(r=>r.phase===2)).toHaveLength(141);
  expect(keralaArchitectureData.sources[1].label).toBe('Second Phase Allotment (Provisional)');
  expect(unpackKeralaArchitectureRows(packKeralaArchitectureRows(keralaArchitectureData.records))).toEqual(keralaArchitectureData.records);
 });
 it('keeps exact phase, source column order and missing cells, not conflated ranks',()=>{
  const f={...DEFAULT_KERALA_ARCHITECTURE_FILTERS,college:'TVE'};
  expect(filterKeralaArchitectureRows(keralaArchitectureData.records,f)[0]).toMatchObject({id:'1:1:4:4',rankRaw:'30'});
  expect(filterKeralaArchitectureRows(keralaArchitectureData.records,{...f,phase:2})[0]).toMatchObject({id:'2:1:4:4',rankRaw:'32'});
  expect(filterKeralaArchitectureRows(keralaArchitectureData.records,{...f,phase:2,category:'DV'})).toEqual([]);
 });
 it('rejects forged provisional status, changed rank, category, phase, hash or duplicate',()=>{
  for(const change of [(d:typeof keralaArchitectureData)=>{d.sources[1].label='Final';},(d:typeof keralaArchitectureData)=>{d.records[0].rankRaw='1';},(d:typeof keralaArchitectureData)=>{d.records[0].category='SC';},(d:typeof keralaArchitectureData)=>{d.records[0].phase=2;},(d:typeof keralaArchitectureData)=>{d.sources[0].sourceSha256='a'.repeat(64);},(d:typeof keralaArchitectureData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(keralaArchitectureData);change(d);expect(()=>parseKeralaArchitectureRanks(d)).toThrow();}
 });
});
