import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/kerala-2026-pg-medical-first-phase-last-ranks.json';
import {keralaPgFirstData,parseKeralaPgFirst,queryKeralaPgFirst,KERALA_PG_FIRST_CATEGORIES,KERALA_PG_FIRST_COURSES} from '@/lib/kerala-pg-medical-first-phase-ranks';
describe('Kerala CEE PG Medical First Phase exact source',()=>{
 it('reconciles complete printed rows, all named cells and literal other categories',()=>{
  const d=keralaPgFirstData;
  expect(d.records).toHaveLength(379);expect(d.sourcePages).toBe(25);expect(d.physicalCells).toBe(5950);
  expect(d.namedNumeric).toBe(657);expect(d.namedDashes).toBe(3133);expect(d.otherNonblank).toBe(136);
  expect(new Set(d.records.map(r=>r.collegeCode)).size).toBe(30);expect(KERALA_PG_FIRST_COURSES).toHaveLength(28);
  expect(d.records[0]).toMatchObject({page:1,tableRow:3,collegeCode:'ALP',course:'M D Anaesthesia',ranks:{SM:'9183',EZ:'-',SC:'45023',ST:'102612'}});
  expect(d.records.find(r=>r.otherCategoriesRaw)?.otherCategoriesRaw).toBe('AC:53142');
  expect(d.records.find(r=>r.page===25&&r.collegeCode==='EMC')?.course).toBe('Diploma in Clinical Pathology');
 });
 it('all exact named programme/category scopes partition the 657 numeric and 3133 dash cells',()=>{
  let numeric=0,dashes=0;
  for(const course of KERALA_PG_FIRST_COURSES)for(const category of KERALA_PG_FIRST_CATEGORIES)for(const typeCode of ['G','S']){
   const q=queryKeralaPgFirst({course,category,typeCode})!;
   expect(q.numericRows.every(r=>r.course===course&&r.typeCode===typeCode&&r.rankRaw!=='-'&&r.rankRaw===r.ranks[category])).toBe(true);
   numeric+=q.numericRows.length;dashes+=q.dashes;
  }
  expect(numeric).toBe(657);expect(dashes).toBe(3133);
  expect(queryKeralaPgFirst({})?.numericRows).toHaveLength(21);
 });
 it('rejects unsupported Phase 2 KN, Other Categories and malformed aliases',()=>{
  for(const input of [{category:'KN'},{category:'AC'},{category:'Other Categories'},{category:['SM','EZ']},{course:'MD General Medicine'},{typeCode:'Government'}])expect(queryKeralaPgFirst(input)).toBeNull();
 });
 it('fails closed on any rank, dash, source, coordinates or Other Categories change',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...v}:r)});
  for(const v of [{...raw,metric:'AIR'},patch({ranks:{...raw.records[0].ranks,SM:'9184'}}),patch({ranks:{...raw.records[0].ranks,EZ:'0'}}),patch({otherCategoriesRaw:'AC:123'}),patch({tableRow:4}),{...raw,source:'https://example.com/'}])expect(()=>parseKeralaPgFirst(v)).toThrow();
 });
});
