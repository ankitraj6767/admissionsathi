import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/kerala-2026-pg-dental-first-phase-last-ranks.json';
import {keralaDentalFirstData,parseKeralaDentalFirst,queryKeralaDentalFirst,KERALA_DENTAL_FIRST_CATEGORIES,KERALA_DENTAL_FIRST_COURSES} from '@/lib/kerala-pg-dental-first-phase-ranks';
describe('Kerala PG Dental First Phase exact source',()=>{
 it('reconciles all rows/named numeric cells/dashes/Other Categories and continuation',()=>{
  const d=keralaDentalFirstData;
  expect(d.records).toHaveLength(120);expect(d.sourcePages).toBe(7);expect(d.physicalCells).toBe(2244);
  expect(d.namedNumeric).toBe(210);expect(d.namedDashes).toBe(1350);expect(d.otherNonblank).toBe(38);
  expect(new Set(d.records.map(r=>r.collegeCode)).size).toBe(20);expect(KERALA_DENTAL_FIRST_COURSES).toHaveLength(9);expect(KERALA_DENTAL_FIRST_CATEGORIES).toHaveLength(13);
  expect(d.records[0]).toMatchObject({page:1,tableRow:3,collegeCode:'KKD',course:'Conservative Dentistry and Endodontics',ranks:{SM:'36',EZ:'-',SC:'1066'}});
  expect(d.records.find(r=>r.otherCategoriesRaw)?.otherCategoriesRaw).toBe('NR:13219');
  expect(d.records.find(r=>r.page===7&&r.collegeCode==='RDC')?.course).toBe('Periodontology');
 });
 it('all exact named programme/category/type scopes partition 210 numeric cells and 1350 dashes',()=>{
  let numeric=0,dashes=0;
  for(const course of KERALA_DENTAL_FIRST_COURSES)for(const category of KERALA_DENTAL_FIRST_CATEGORIES)for(const typeCode of ['G','S']){
   const q=queryKeralaDentalFirst({course,category,typeCode})!;
   expect(q.numericRows.every(r=>r.course===course&&r.typeCode===typeCode&&r.rankRaw!=='-'&&r.rankRaw===r.ranks[category])).toBe(true);
   numeric+=q.numericRows.length;dashes+=q.dashes;
  }
  expect(numeric).toBe(210);expect(dashes).toBe(1350);
  expect(queryKeralaDentalFirst({})?.numericRows).toHaveLength(19);
 });
 it('rejects Other Categories, course aliases and repeated values',()=>{
  for(const f of [{category:'NR'},{category:'Other Categories'},{category:['SM','EZ']},{course:'MDS Conservative Dentistry'},{typeCode:'Government'}])expect(queryKeralaDentalFirst(f)).toBeNull();
 });
 it('fails closed on altered rank, dashes, coordinates or other-category fields',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...v}:r)});
  for(const v of [{...raw,metric:'AIR'},patch({ranks:{...raw.records[0].ranks,SM:'37'}}),patch({ranks:{...raw.records[0].ranks,EZ:'0'}}),patch({otherCategoriesRaw:'NR:123'}),patch({tableRow:4}),{...raw,source:'https://example.com/'}])expect(()=>parseKeralaDentalFirst(v)).toThrow();
 });
});
