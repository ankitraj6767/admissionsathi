import { describe,expect,it } from 'vitest';
import data from '../../../data/verified/mcc-ug-historical-sources.json';
import { DEFAULT_MCC_FILTERS, filterMccRecords, mccGuide, validateMccGuide } from '@/lib/mcc-historical-sources';

describe('MCC historical source directory',()=>{
 it('keeps exact reviewed years, document classes and sources without rank claims',()=>{
  expect(mccGuide.closingRankTableStatus).toBe('not-verified');
  expect(mccGuide.records).toHaveLength(13);
  expect(mccGuide.records.every(r=>r.indexUrl.startsWith('https://mcc.nic.in/')&&r.documentUrl.startsWith('https://cdnbbsr.s3waas.gov.in/'))).toBe(true);
  expect(mccGuide.records.every(r=>!('closingRank' in r)&&!('rank' in r)&&!('candidateId' in r))).toBe(true);
  expect(mccGuide.records.find(r=>r.id==='2026-second-stray-result')?.scope).toMatch(/MBBS second special/);
  expect(mccGuide.records.find(r=>r.id==='2026-special-result')?.scope).toMatch(/BDS and B.Sc Nursing Round 5/);
 });
 it('filter exact cycle, document kind and round without extrapolation',()=>{
  expect(filterMccRecords(mccGuide.records,{...DEFAULT_MCC_FILTERS,year:'2025',kind:'final-allotment'})).toHaveLength(3);
  expect(filterMccRecords(mccGuide.records,{...DEFAULT_MCC_FILTERS,year:'2026',kind:'seat-matrix'})).toHaveLength(1);
  expect(filterMccRecords(mccGuide.records,{...DEFAULT_MCC_FILTERS,year:'2025',round:'Second MBBS stray round'})).toEqual([]);
 });
 it('rejects spoofed official URL, duplicate record, unverified closing ranks or candidate rows',()=>{
  const fake=structuredClone(data);fake.records[0].documentUrl='https://cdnbbsr.s3waas.gov.in.example.org/fake.pdf';expect(()=>validateMccGuide(fake)).toThrow();
  const duplicate=structuredClone(data);duplicate.records[1]=duplicate.records[0];expect(()=>validateMccGuide(duplicate)).toThrow(/Duplicate/);
  const rank=structuredClone(data);Object.assign(rank.records[0],{closingRank:100});expect(()=>validateMccGuide(rank)).toThrow();
  const candidate=structuredClone(data);Object.assign(candidate.records[0],{candidateRows:[{rank:1}]});expect(()=>validateMccGuide(candidate)).toThrow();
  const status=structuredClone(data);status.closingRankTableStatus='verified';expect(()=>validateMccGuide(status)).toThrow();
 });
});
