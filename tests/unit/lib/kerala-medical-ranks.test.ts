import {describe,it,expect} from 'vitest';
import {keralaMedicalData,parseKeralaMedicalRanks} from '@/lib/kerala-medical-ranks';
import {filterKeralaMedicalRows,DEFAULT_KERALA_MEDICAL_FILTERS,packKeralaMedicalRows,unpackKeralaMedicalRows} from '@/lib/kerala-medical-filters';
describe('Kerala CEE official medical evidence',()=>{
 it('preserves all 231 printed Type G rank cells and 20 college codes across two courses',()=>{
  expect(keralaMedicalData.records).toHaveLength(231);expect(new Set(keralaMedicalData.records.map(r=>r.collegeCode)).size).toBe(20);
  expect(keralaMedicalData.records.filter(r=>r.course==='MBBS')).toHaveLength(168);expect(keralaMedicalData.records.filter(r=>r.course==='BDS')).toHaveLength(63);
  expect(unpackKeralaMedicalRows(packKeralaMedicalRows(keralaMedicalData.records))).toEqual(keralaMedicalData.records);
 });
 it('keeps course/category/college and rank source coordinates exact and omits dashes',()=>{
  const f={...DEFAULT_KERALA_MEDICAL_FILTERS,college:'KKM'};
  expect(filterKeralaMedicalRows(keralaMedicalData.records,f)[0]).toMatchObject({id:'1:4:4',rankRaw:'205',course:'MBBS',category:'SM'});
  expect(filterKeralaMedicalRows(keralaMedicalData.records,{...f,course:'BDS',college:'KKD'})[0]).toMatchObject({id:'3:2:4',rankRaw:'2344'});
  expect(filterKeralaMedicalRows(keralaMedicalData.records,{...f,college:'IDM'})).toEqual([]);
 });
 it('rejects altered source rank, category, type, course, hash, or duplicate',()=>{
  for(const change of [(d:typeof keralaMedicalData)=>{d.records[0].rankRaw='1';},(d:typeof keralaMedicalData)=>{d.records[0].category='SC';},(d:typeof keralaMedicalData)=>{Object.assign(d.records[0],{typeCode:'S'});},(d:typeof keralaMedicalData)=>{d.records[0].course='BDS';},(d:typeof keralaMedicalData)=>{Object.assign(d,{sourceSha256:'a'.repeat(64)});},(d:typeof keralaMedicalData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(keralaMedicalData);change(d);expect(()=>parseKeralaMedicalRanks(d)).toThrow();}
 });
});
