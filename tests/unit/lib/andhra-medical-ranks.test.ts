import {describe,it,expect} from 'vitest';
import {andhraMedicalData,parseAndhraMedicalRanks} from '@/lib/andhra-medical-ranks';
import {ANDHRA_MEDICAL_SCOPES,ANDHRA_MEDICAL_CATEGORIES,ANDHRA_MEDICAL_DEFAULT,parseAndhraMedicalFilters,queryAndhraMedicalRows,parseAndhraMedicalRank,andhraMedicalComparison} from '@/lib/andhra-medical-rank-filters';
import raw from '../../../data/verified/andhra-2025-cq-medical-last-ranks.json';
describe('Andhra MBBS CQ exact historical source',()=>{
 it('reconciles every category cell and literal colleges, omits aggregate rows',()=>{
  const d=andhraMedicalData;
  expect(Object.values(d.counts).reduce((a,b)=>a+b,0)).toBe(504);
  expect(d.counts.included+d.counts.collegeBlankExcluded).toBe(39*12);
  expect(d.counts.areaSummaryPairsExcluded+d.counts.areaSummaryBlankExcluded).toBe(3*12);
  expect(new Set(d.records.map(r=>r.code)).size).toBe(37);
  expect(d.records.find(r=>r.code==='AMCV'&&r.category==='OC')).toMatchObject({scope:'AU',score:537,rank:18927,collegeName:'Andhra Medical College, Visakhapatnam',rosterSerial:1});
  expect(d.records.some(r=>['AU','SVU','SWI'].includes(r.sourceLabel))).toBe(false);
 });
 it('keeps all three literal SMCV scopes independent; missing categories remain unfilled',()=>{
  for(const [scope,rank] of [['SWI-APUR',23720],['SWI-AU',29959],['SWI-SVU',43916]] as const){
   const rows=queryAndhraMedicalRows(andhraMedicalData.records,{scope,category:'OC'});
   expect(rows).toHaveLength(1);
   expect(rows[0]).toMatchObject({rank,code:'SMCV',sourceLabel:'SMCV- '+scope.slice(4)});
  }
  expect(queryAndhraMedicalRows(andhraMedicalData.records,{scope:'SWI-APUR',category:'BCC'})).toHaveLength(0);
 });
 it('scopes all 362 rows exactly once and payload never exceeds 21',()=>{
  let all=0;
  for(const scope of ANDHRA_MEDICAL_SCOPES)for(const category of ANDHRA_MEDICAL_CATEGORIES){
   const rows=queryAndhraMedicalRows(andhraMedicalData.records,{scope,category});
   expect(rows.length).toBeLessThanOrEqual(21);all+=rows.length;
   expect(rows.every(r=>r.scope===scope&&r.category===category)).toBe(true);
  }
  expect(all).toBe(362);
 });
 it('rejects changed values, source, literal label or duplicate coordinates',()=>{
  const change=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const invalid of [change({rank:24509}),change({score:530}),change({sourceLabel:'AU'}),change({collegeName:'Other institution'}),change({scope:'SVU'}),{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseAndhraMedicalRanks(invalid)).toThrow();
 });
 it('fails closed for invalid filters and full malformed rank drafts',()=>{
  expect(parseAndhraMedicalFilters({})).toEqual(ANDHRA_MEDICAL_DEFAULT);
  for(const f of [{scope:'SWI'},{scope:'APUR'},{category:'SC'},{category:['SC1','SC2']},{scope:['AU','SVU']},{category:'OBC'}])expect(parseAndhraMedicalFilters(f)).toBeNull();
  for(const rank of ['1.2','1,000','0','1e3','001',' 100','3000001','1'.repeat(100)])expect(parseAndhraMedicalRank(rank)).toBeNull();
  expect(parseAndhraMedicalRank('18927')).toBe(18927);
  expect(andhraMedicalComparison(18927,18927)).toContain('Equals');
  expect(andhraMedicalComparison(18926,18927)).toContain('earlier');
  expect(andhraMedicalComparison(18928,18927)).toContain('later');
 });
});
