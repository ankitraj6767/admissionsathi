import { describe,it,expect } from 'vitest';
import { parseProgrammeComparisonIds, addProgrammeComparisonId, programmeComparisonHref } from '@/lib/programme-comparison';
describe('bounded public programme comparison selection',()=>{
 const a='a'.repeat(24),b='b'.repeat(24),c='c'.repeat(24),d='d'.repeat(24),e='e'.repeat(24);
 it('normalizes valid public IDs, preserves order and deduplicates',()=>{
  expect(parseProgrammeComparisonIds(a.toUpperCase()+','+b+','+a)).toEqual([a,b]);
  expect(programmeComparisonHref([b,a])).toBe('/compare-programmes?programmes='+b+','+a);
  expect(parseProgrammeComparisonIds([a,b,c,d].join(','))).toHaveLength(4);
 });
 it('rejects malformed, excessive, repeated query arrays and injected identifiers',()=>{
  for(const invalid of [[a,b],a+',',a+',javascript:alert(1)',[a,b,c,d,e].join(','),'x'.repeat(200),'{ "$ne": null }'])expect(parseProgrammeComparisonIds(invalid)).toBeNull();
  expect(addProgrammeComparisonId([a,b,c,d],e)).toBeNull();
  expect(addProgrammeComparisonId([a,b,c,d],a)).toEqual([a,b,c,d]);
  expect(addProgrammeComparisonId([a],b)).toEqual([a,b]);
 });
});
