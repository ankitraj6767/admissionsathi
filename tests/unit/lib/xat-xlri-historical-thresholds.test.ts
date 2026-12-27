import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import data from '../../../data/verified/xat-xlri-2024-2025-percentile-thresholds.json';
import {XAT_XLRI_FACTS_HASH,XAT_XLRI_SUMMARY,getXatXlriSource} from '@/lib/xat-xlri-historical-thresholds';
import {parseXatScope,parseXatPercentile,compareXatPercentiles} from '@/lib/xat-xlri-threshold-scope';
describe('exact official XLRI 2024 and 2025 XAT thresholds',()=>{
 it('pins all 64 threshold cells and exact years/prog/labels',()=>{
  expect(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')).toBe(XAT_XLRI_FACTS_HASH);
  expect(XAT_XLRI_SUMMARY).toMatchObject({years:2,tables:4,rows:16,thresholds:64,sourceDataCells:96,sourceCellsIncludingHeaders:124,corroborationCells:62});
  expect(getXatXlriSource({year:'2024',programme:'BM'})?.rows).toEqual([['ENGINEER','MALE','>=96','>=86','>=83','>=85'],['ENGINEER','FEMALE','>=91','>=81','>=80','>=80'],['NON-ENGINEER','MALE','>=95','>=85','>=83','>=86'],['NON-ENGINEER','FEMALE','>=90','>=80','>=80','>=81']]);
  expect(getXatXlriSource({year:'2024',programme:'HRM'})?.rows).toEqual([['ENGINEER','MALE','>=95','>=80','>=90','>=85'],['ENGINEER','FEMALE','>=90','>=73','>=85','>=78'],['NON-ENGINEER','MALE','>=93','>=75','>=90','>=85'],['NON-ENGINEER','FEMALE','>=88','>=68','>=85','>=78']]);
  expect(getXatXlriSource({year:'2025',programme:'BM'})?.rows).toEqual([['ENGINEER/TECH','MALE','>=96','>=88','>=84','>=84'],['ENGINEER/TECH','FEMALE','>=91','>=82','>=80','>=80'],['NON-ENGINEER','MALE','>=96','>=88','>=84','>=84'],['NON-ENGINEER','FEMALE','>=91','>=82','>=80','>=80']]);
  expect(getXatXlriSource({year:'2025',programme:'HRM'})?.rows).toEqual([['ENGINEER/TECH','MALE','>=95','>=83','>=90','>=87'],['ENGINEER/TECH','FEMALE','>=90','>=73','>=85','>=80'],['NON-ENGINEER','MALE','>=93','>=76','>=90','>=87'],['NON-ENGINEER','FEMALE','>=87','>=68','>=85','>=80']]);
 });
 it('whole decimal validated 0–100 inclusive, precise boundary subdivisions',()=>{
  expect(parseXatPercentile('0')).toBe(0);expect(parseXatPercentile('100.000000')).toBe(100000000);expect(parseXatPercentile('95.999999')).toBe(95999999);
  for(const raw of ['','-1','01',' 99','99 ','1e2','100.000001','99.9999999','96x','96.','101','960'])expect(parseXatPercentile(raw)).toBeNull();
 });
 it('four fixed-point comparisons require exact scope and confirmation',()=>{
  const row=getXatXlriSource({year:'2025',programme:'BM'})!.rows[0];
  expect(compareXatPercentiles(row,['96','88','84','84'],true)).toEqual([true,true,true,true]);expect(compareXatPercentiles(row,['95.999999','88','84','83.99'],true)).toEqual([false,true,true,false]);expect(compareXatPercentiles(row,['96','88','84','84'],false)).toBeNull();expect(compareXatPercentiles(row,['96','88','84','84x'],true)).toBeNull();expect(compareXatPercentiles(undefined,['96','88','84','84'],true)).toBeNull();
  expect(parseXatScope({})).toEqual({year:'2025',programme:'BM'});
  for(const q of [{year:'2026',programme:'BM'},{year:'2027',programme:'BM'},{year:'2025',programme:'PGDM'},{year:['2024','2025'],programme:'BM'},{year:'2025',programme:'BM',total:'96'}])expect(parseXatScope(q)).toBeNull();
 });
});
