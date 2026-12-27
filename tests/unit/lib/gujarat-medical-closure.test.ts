import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/gujarat-2026-compiled-medical-closure.json';
import {gujaratMedicalData,parseGujaratMedicalClosure} from '@/lib/gujarat-medical-closure';
import {parseGujaratMedicalFilters,queryGujaratMedicalRows,parseGujaratMedicalRank,gujaratMedicalComparison,GUJARAT_MEDICAL_DEFAULT,gujaratMedicalHref,GUJARAT_MEDICAL_COURSES,GUJARAT_MEDICAL_QUOTAS,GUJARAT_MEDICAL_CATEGORIES} from '@/lib/gujarat-medical-closure-filters';
describe('Gujarat issuer compiled closure',()=>{
 it('reconciles all printed category cells and exact source example',()=>{
  const d=gujaratMedicalData;
  expect(Object.values(d.counts).reduce((a,b)=>a+b)).toBe(2215);
  expect(Object.values(d.sectionRows).reduce((a,b)=>a+b)).toBe(443);
  expect(d.records).toHaveLength(564);
  expect(d.records.find(r=>r.id==='1:1:OPEN')).toMatchObject({code:'AMED',quota:'GQ',course:'MEDICAL',score:624,rank:4446,percentile:'99.7776',collegeName:'B. J Medical College Ahmedabad'});
  expect(d.records.find(r=>r.id==='1:1:SC')).toMatchObject({rank:29017,score:561});
 });
 it('fails closed for a changed rank, label, source or count',()=>{
  for(const changed of [
   {...raw,records:raw.records.map((r,i)=>i===0?{...r,rank:r.rank+1}:r)},
   {...raw,records:raw.records.map((r,i)=>i===0?{...r,collegeName:'Different institution'}:r)},
   {...raw,source:'https://example.com/'},
   {...raw,counts:{...raw.counts,converted:371}},
   {...raw,records:[...raw.records.slice(1),raw.records[1]]}
  ])expect(()=>parseGujaratMedicalClosure(changed)).toThrow();
 });
 it('only returns exact issuer scope and bounded pages, including all 564 records once',()=>{
  let total=0;
  for(const course of GUJARAT_MEDICAL_COURSES)for(const quota of GUJARAT_MEDICAL_QUOTAS)for(const category of GUJARAT_MEDICAL_CATEGORIES){
   const scope={course,quota,category};const first=queryGujaratMedicalRows(gujaratMedicalData.records,scope,1);
   const all=Array.from({length:first.pageCount},(_,i)=>queryGujaratMedicalRows(gujaratMedicalData.records,scope,i+1));
   expect(all.every(p=>p.rows.length<=24)).toBe(true);
   const rows=all.flatMap(p=>p.rows);expect(rows).toHaveLength(first.total);
   expect(rows.every(r=>r.course===course&&r.quota===quota&&r.category===category)).toBe(true);
   total+=rows.length;
  }
  expect(total).toBe(564);
 });
 it('rejects invalid/array filters and malformed page, defaults exact scope',()=>{
  expect(parseGujaratMedicalFilters({})).toEqual({...GUJARAT_MEDICAL_DEFAULT,page:1});
  for(const invalid of [{category:'EWS'},{category:['OPEN']},{quota:'all'},{course:['MEDICAL','DENTAL']},{page:'0'},{page:'1e2'},{page:['1','2']}])expect(parseGujaratMedicalFilters(invalid)).toBeNull();
  expect(gujaratMedicalHref(GUJARAT_MEDICAL_DEFAULT,2)).toBe('/gujarat-medical-historical-ranks?course=MEDICAL&quota=GQ&category=OPEN&page=2');
 });
 it('accepts only complete numeric rank and uses literal earlier/equal/later arithmetic',()=>{
  for(const raw of ['1.2','1e3','1,234',' 123','123 ','0001','0','3000001','1'.repeat(100)])expect(parseGujaratMedicalRank(raw)).toBeNull();
  expect(parseGujaratMedicalRank('4446')).toBe(4446);
  expect(gujaratMedicalComparison(4445,4446)).toMatch(/earlier/);
  expect(gujaratMedicalComparison(4446,4446)).toMatch(/Equals/);
  expect(gujaratMedicalComparison(4447,4446)).toMatch(/later/);
 });
});
