import {describe,it,expect} from 'vitest';
import {gujaratMedicalDriftData,parseGujaratMedicalDrift,queryGujaratDrift,parseGujaratDriftFilters,gujaratDriftHref,GUJARAT_DRIFT_COURSES} from '@/lib/gujarat-medical-historical-drift';
import {GUJARAT_MEDICAL_DEFAULT,GUJARAT_MEDICAL_QUOTAS,GUJARAT_MEDICAL_CATEGORIES} from '@/lib/gujarat-medical-closure-filters';
import raw from '../../../data/verified/gujarat-2025-26-exact-rank-drift.json';
import current from '../../../data/verified/gujarat-2026-compiled-medical-closure.json';
describe('exact Gujarat historical rank change',()=>{
 it('reconciles counts in both cohorts and exact published example',()=>{
  const d=gujaratMedicalDriftData;
  expect(d.priorCounts.published+d.priorCounts.converted+d.priorCounts.blankOrZero+d.priorCounts.meritOnly).toBe(730);
  expect(d.records.length+d.exclusions.labelConflict+d.exclusions.noPriorCompleteTriple+d.exclusions.ayushOutOfScope).toBe(564);
  expect(d.records.length+d.exclusions.labelConflict+d.exclusions.priorOnly).toBe(306);
  expect(d.records[0]).toMatchObject({code:'AMED',quota:'GQ',category:'OPEN',rank2025:4016,rank2026:4446,page2025:1,row2025:1,page2026:1,row2026:1});
  const map=new Map(current.records.map(r=>[r.id,r]));
  for(const r of d.records){
   expect(map.get(r.id)).toMatchObject({code:r.code,quota:r.quota,category:r.category,course:r.course,collegeName:r.collegeName,rank:r.rank2026,page:r.page2026,row:r.row2026});
   expect(['MEDICAL','DENTAL']).toContain(r.course);
  }
  expect(d.records.some(r=>r.code==='VALMED'&&r.quota==='GQ')).toBe(false);
 });
 it('rejects changed historical ranks, coordinates, labels, scope, source or duplicate',()=>{
  const mutate=(patch:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...patch}:r)});
  for(const bad of [mutate({rank2025:4017}),mutate({rank2026:4447}),mutate({row2025:2}),mutate({collegeName:'Different institution'}),mutate({course:'DENTAL'}),{...raw,source2025:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseGujaratMedicalDrift(bad)).toThrow();
 });
 it('only filters exact scope, all records once, statistics cover complete selected scope not page',()=>{
  let all=0;
  for(const course of GUJARAT_DRIFT_COURSES)for(const quota of GUJARAT_MEDICAL_QUOTAS)for(const category of GUJARAT_MEDICAL_CATEGORIES){
   const scope={course,quota,category},first=queryGujaratDrift(gujaratMedicalDriftData.records,scope,1);
   const pages=Array.from({length:first.pageCount},(_,i)=>queryGujaratDrift(gujaratMedicalDriftData.records,scope,i+1));
   const rows=pages.flatMap(p=>p.rows);
   expect(rows).toHaveLength(first.total);all+=rows.length;
   expect(first.earlier+first.equal+first.later).toBe(first.total);
   expect(pages.every(p=>p.rows.length<=24&&p.medianAbsoluteChange===first.medianAbsoluteChange)).toBe(true);
   expect(rows.every(r=>r.course===course&&r.quota===quota&&r.category===category)).toBe(true);
  }
  expect(all).toBe(222);
 });
 it('rejects unsupported AYUSH and malformed scope rather than silently widening',()=>{
  for(const input of [{course:'AYURVEDIC'},{course:'HOMEOPATHY'},{category:['OPEN']},{quota:'NRI'},{page:'0'}])expect(parseGujaratDriftFilters(input)).toBeNull();
  expect(parseGujaratDriftFilters({})).toEqual({...GUJARAT_MEDICAL_DEFAULT,page:1});
  expect(gujaratDriftHref(GUJARAT_MEDICAL_DEFAULT,2)).toContain('course=MEDICAL&quota=GQ&category=OPEN&page=2');
 });
});
