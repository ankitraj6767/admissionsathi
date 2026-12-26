import {describe,it,expect} from 'vitest';
import {keralaPharmacyData,parseKeralaPharmacyRanks} from '@/lib/kerala-pharmacy-ranks';
import {filterKeralaPharmacyRows,DEFAULT_KERALA_PHARMACY_FILTERS,packKeralaPharmacyRows,unpackKeralaPharmacyRows} from '@/lib/kerala-pharmacy-filters';
describe('official Kerala CEE pharmacy evidence',()=>{
 it('preserves 390 exact numeric cells across 68 codes and both published types',()=>{
  const {records}=keralaPharmacyData;expect(records).toHaveLength(390);expect(new Set(records.map(r=>r.collegeCode)).size).toBe(68);expect(records.filter(r=>r.typeCode==='G')).toHaveLength(51);expect(records.filter(r=>r.typeCode==='S')).toHaveLength(339);expect(unpackKeralaPharmacyRows(packKeralaPharmacyRows(records))).toEqual(records);
 });
 it('keeps type and column exact and omits dash cells',()=>{const f={...DEFAULT_KERALA_PHARMACY_FILTERS,college:'ALB'};expect(filterKeralaPharmacyRows(keralaPharmacyData.records,f)[0]).toMatchObject({id:'1:3:4',rankRaw:'1249'});expect(filterKeralaPharmacyRows(keralaPharmacyData.records,{...f,category:'LA'})).toEqual([]);expect(filterKeralaPharmacyRows(keralaPharmacyData.records,{...f,typeCode:'S'})).toEqual([]);});
 it('rejects altered value, category, type, duplicate or source hash',()=>{for(const change of [(d:typeof keralaPharmacyData)=>{d.records[0].rankRaw='1';},(d:typeof keralaPharmacyData)=>{d.records[0].category='SC';},(d:typeof keralaPharmacyData)=>{d.records[0].typeCode='S';},(d:typeof keralaPharmacyData)=>{Object.assign(d,{sourceSha256:'a'.repeat(64)});},(d:typeof keralaPharmacyData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(keralaPharmacyData);change(d);expect(()=>parseKeralaPharmacyRanks(d)).toThrow();}});
});
