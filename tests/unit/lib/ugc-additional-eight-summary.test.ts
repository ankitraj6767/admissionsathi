import {describe,it,expect} from 'vitest';
import report from '../../../data/verified/ugc-additional-eight-source-readiness-r80.json';
import {getUgcAdditionalEightSummary} from '@/lib/admin/ugc-additional-eight-summary';
describe('additional eight source-only report summary',()=>{
 it('preserves only the fixed exact public evidence rows and withheld scope',()=>{
  const r=getUgcAdditionalEightSummary()!;
  expect(r).toMatchObject({sourceRegistryCount:2807,sourceCandidates:8,completeOfflineShapes:0});
  expect(r.rows.map(x=>x.sourceId)).toEqual(report.candidates.map(x=>x.sourceId));
  expect(r.withheld).toHaveLength(7);
  for(const row of r.rows){
   expect(Object.keys(row).sort()).toEqual(['sourceId','registryName','issuerName','city','state','pin','registryType','ownershipMapping','website','location','type','registry','evidenceNote'].sort());
   for(const url of [row.website,row.location,row.type,row.registry])expect(url).toMatch(/^https:\/\//);
  }
 });
 it('changed counts, reference paths or source evidence fail closed',()=>{
  expect(getUgcAdditionalEightSummary({...report,completeCanonicalDrafts:8})).toBeNull();
  expect(getUgcAdditionalEightSummary(null)).toBeNull();
  const r=structuredClone(report);r.candidates[0]!.issuerLocationEvidenceUrl='https://example.com/';
  expect(getUgcAdditionalEightSummary(r)).toBeNull();
 });
});
