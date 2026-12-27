import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/kerala-2026-pg-nursing-first-phase-last-ranks.json';
import {keralaNursingFirstData,parseKeralaNursingFirst,queryKeralaNursingFirst,KERALA_NURSING_FIRST_CATEGORIES,KERALA_NURSING_FIRST_COURSES} from '@/lib/kerala-pg-nursing-first-phase-ranks';
describe('Kerala PG Nursing First Phase exact source',()=>{
 it('reconciles all rows/named numeric cells/dashes/Other Categories and continuation',()=>{
  const d=keralaNursingFirstData;
  expect(d.records).toHaveLength(92);expect(d.sourcePages).toBe(6);expect(d.physicalCells).toBe(1428);
  expect(d.namedNumeric).toBe(161);expect(d.namedDashes).toBe(759);expect(d.otherNonblank).toBe(3);
  expect(new Set(d.records.map(r=>r.collegeCode)).size).toBe(31);expect(KERALA_NURSING_FIRST_COURSES).toHaveLength(5);
  expect(KERALA_NURSING_FIRST_CATEGORIES).toEqual(['SM','EZ','MU','BH','LA','KU','BX','SC','ST','EW']);
  expect(d.records[0]).toMatchObject({page:1,tableRow:3,collegeCode:'ALN',course:'Child Health Nursing (Paediatric Nursing)',ranks:{SM:'128',EZ:'-',SC:'245'}});
  expect(d.records.find(r=>r.otherCategoriesRaw)?.otherCategoriesRaw).toBe('MQ:4');
  expect(d.records.find(r=>r.page===6&&r.collegeCode==='MIN')?.course).toBe('Obstetrics & Gynaaecology Nursing');
 });
 it('all exact named programme/category/type scopes partition 161 numeric cells and 759 dashes',()=>{
  let numeric=0,dashes=0;
  for(const course of KERALA_NURSING_FIRST_COURSES)for(const category of KERALA_NURSING_FIRST_CATEGORIES)for(const typeCode of ['G','S']){
   const q=queryKeralaNursingFirst({course,category,typeCode})!;
   expect(q.numericRows.every(r=>r.course===course&&r.typeCode===typeCode&&r.rankRaw!=='-'&&r.rankRaw===r.ranks[category])).toBe(true);
   numeric+=q.numericRows.length;dashes+=q.dashes;
  }
  expect(numeric).toBe(161);expect(dashes).toBe(759);
  expect(queryKeralaNursingFirst({})?.numericRows).toHaveLength(11);
 });
 it('rejects Other Categories, course aliases and repeated values',()=>{
  for(const f of [{category:'MQ'},{category:'Other Categories'},{category:['SM','EZ']},{course:'Obstetrics & Gynaecology Nursing'},{typeCode:'Government'}])expect(queryKeralaNursingFirst(f)).toBeNull();
 });
 it('fails closed on altered rank, dashes, coordinates or other-category fields',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...v}:r)});
  for(const v of [{...raw,metric:'AIR'},patch({ranks:{...raw.records[0].ranks,SM:'129'}}),patch({ranks:{...raw.records[0].ranks,EZ:'0'}}),patch({otherCategoriesRaw:'MQ:123'}),patch({tableRow:4}),{...raw,source:'https://example.com/'}])expect(()=>parseKeralaNursingFirst(v)).toThrow();
 });
});
