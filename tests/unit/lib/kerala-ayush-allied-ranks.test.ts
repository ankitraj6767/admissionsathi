import {describe,it,expect} from 'vitest';
import {keralaAyushAlliedData,parseKeralaAyushAlliedRanks} from '@/lib/kerala-ayush-allied-ranks';
import {filterKeralaAyushAlliedRows,DEFAULT_KERALA_AYUSH_ALLIED_FILTERS,packKeralaAyushAlliedRows,unpackKeralaAyushAlliedRows} from '@/lib/kerala-ayush-allied-filters';
describe('Kerala CEE official AYUSH/allied evidence',()=>{
 it('preserves all 361 printed numeric cells across 13 programmes, 34 college codes and 38 institute/course combinations',()=>{
  expect(keralaAyushAlliedData.records).toHaveLength(361);expect(keralaAyushAlliedData.courses).toHaveLength(13);
  expect(new Set(keralaAyushAlliedData.records.map(r=>r.collegeCode)).size).toBe(34);expect(new Set(keralaAyushAlliedData.records.map(r=>r.course+'|'+r.collegeCode)).size).toBe(38);
  expect(keralaAyushAlliedData.records.filter(r=>r.typeCode==='G')).toHaveLength(259);expect(keralaAyushAlliedData.records.filter(r=>r.typeCode==='S')).toHaveLength(102);
  expect(unpackKeralaAyushAlliedRows(packKeralaAyushAlliedRows(keralaAyushAlliedData.records))).toEqual(keralaAyushAlliedData.records);
 });
 it('keeps repeated college code across different programmes, BAMS and S type BSMS distinct',()=>{
  const f={...DEFAULT_KERALA_AYUSH_ALLIED_FILTERS,college:'COA'};
  expect(filterKeralaAyushAlliedRows(keralaAyushAlliedData.records,{...f,course:'B.Sc. (Hons.) Agriculture'})[0]).toMatchObject({id:'1:3:4',rankRaw:'7270'});
  expect(filterKeralaAyushAlliedRows(keralaAyushAlliedData.records,{...f,course:'B.Tech Biotechnology'})[0]).toMatchObject({id:'3:9:4',rankRaw:'11014'});
  expect(filterKeralaAyushAlliedRows(keralaAyushAlliedData.records,{...f,college:'TVA'})[0]).toMatchObject({id:'1:18:4',rankRaw:'7718'});
  expect(filterKeralaAyushAlliedRows(keralaAyushAlliedData.records,{...f,course:'BSMS',typeCode:'S',college:'SGS'})[0]).toMatchObject({id:'4:12:4',rankRaw:'33689'});
  expect(filterKeralaAyushAlliedRows(keralaAyushAlliedData.records,{...f,course:'BSMS',typeCode:'G',college:'SGS'})).toEqual([]);
 });
 it('rejects changed category, institution type/course, rank, source SHA or duplicate',()=>{
  for(const change of [(d:typeof keralaAyushAlliedData)=>{d.records[0].rankRaw='1';},(d:typeof keralaAyushAlliedData)=>{d.records[0].category='SC';},(d:typeof keralaAyushAlliedData)=>{d.records[0].typeCode='S';},(d:typeof keralaAyushAlliedData)=>{d.records[0].course='BAMS';},(d:typeof keralaAyushAlliedData)=>{Object.assign(d,{sourceSha256:'a'.repeat(64)});},(d:typeof keralaAyushAlliedData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(keralaAyushAlliedData);change(d);expect(()=>parseKeralaAyushAlliedRanks(d)).toThrow();}
 });
});
