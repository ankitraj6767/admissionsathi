import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/cg-medical-2026-round1-ranks.json';
import {cgMedicalData,parseCgMedicalRanks} from '@/lib/cg-medical-round1-ranks';
import {CG_MEDICAL_DEFAULT,CG_MEDICAL_COURSES,CG_MEDICAL_QUOTAS,CG_MEDICAL_CATEGORIES,CG_MEDICAL_SUBCATEGORIES,CG_MEDICAL_GENDERS,parseCgMedicalFilters,queryCgMedicalRows,parseCgMedicalStateRank,cgMedicalRelation} from '@/lib/cg-medical-round1-filters';
describe('CGDME exact historical State Rank and score source',()=>{
 it('reconciles every source count, literal state rank, and printed example',()=>{
  const d=cgMedicalData;
  expect(d.metric).toBe('State rank');expect(d.records).toHaveLength(331);expect(new Set(d.records.map(r=>r.institute)).size).toBe(28);
  for(const counts of [d.courseRows,d.quotaRows,d.categoryRows,d.subcategoryRows,d.genderRows])expect(Object.values(counts).reduce((a,b)=>a+b,0)).toBe(331);
  expect(d.records[0]).toMatchObject({institute:'Pt. Jawahar Lal Nehru Memorial Medical College, Raipur C.G.',course:'MBBS',quota:'Govt. Quota',category:'OBC',subcategory:'NO',gender:'Both',openingStateRank:65,closingStateRank:116,openingNeetScore:583,closingNeetScore:569,page:1,row:1});
  expect(Object.keys(d.records[0])).not.toContain('openingAir');
 });
 it('all 331 exact records appear once, max21 scope, no conflation of Both/Female or subcategories',()=>{
  let total=0;
  for(const course of CG_MEDICAL_COURSES)for(const quota of CG_MEDICAL_QUOTAS)for(const category of CG_MEDICAL_CATEGORIES)for(const subcategory of CG_MEDICAL_SUBCATEGORIES)for(const gender of CG_MEDICAL_GENDERS){
   const f={course,quota,category,subcategory,gender};const rows=queryCgMedicalRows(cgMedicalData.records,f);total+=rows.length;
   expect(rows.length).toBeLessThanOrEqual(21);expect(rows.every(r=>r.course===course&&r.quota===quota&&r.category===category&&r.subcategory===subcategory&&r.gender===gender)).toBe(true);
  }
  expect(total).toBe(331);
  const both=queryCgMedicalRows(cgMedicalData.records,CG_MEDICAL_DEFAULT);const female=queryCgMedicalRows(cgMedicalData.records,{...CG_MEDICAL_DEFAULT,gender:'Female'});
  expect(both.find(r=>r.id==='1:7')?.closingStateRank).toBe(64);
  expect(female.find(r=>r.id==='1:8')?.closingStateRank).toBe(47);
  expect(both.some(r=>r.id==='1:8')).toBe(false);
 });
 it('fails closed when source metric, rank, score, label, source, or coordinates changed',()=>{
  const patch=(obj:Record<string,unknown>)=>({...raw,records:raw.records.map((r,i)=>i===0?{...r,...obj}:r)});
  for(const bad of [patch({openingStateRank:66}),patch({closingNeetScore:568}),patch({gender:'Female'}),patch({subcategory:'PH'}),patch({category:'Special ST'}),patch({openingStateRank:117}),patch({openingNeetScore:568}),{...raw,metric:'AIR'},{...raw,source:'https://example.com/'},{...raw,records:[...raw.records.slice(1),raw.records[1]]}])expect(()=>parseCgMedicalRanks(bad)).toThrow();
 });
 it('rejects ambiguous/repeated filters without widening',()=>{
  expect(parseCgMedicalFilters({})).toEqual(CG_MEDICAL_DEFAULT);
  for(const f of [{gender:'General'},{gender:['Both','Female']},{quota:'Government'},{category:'ST-Special'},{subcategory:'all'},{course:'M.B.B.S.'}])expect(parseCgMedicalFilters(f)).toBeNull();
  expect(queryCgMedicalRows(cgMedicalData.records,{course:'BDS',quota:'Jain Minority Quota',category:'UR',subcategory:'NO',gender:'Female'})).toHaveLength(0);
 });
 it('checks whole State Rank and exact inclusive numerical ranges only',()=>{
  for(const raw of ['1,000','1e3','1.2','0','001',' 100','3000001','1'.repeat(100)])expect(parseCgMedicalStateRank(raw)).toBeNull();
  expect(parseCgMedicalStateRank('64')).toBe(64);
  const r={openingStateRank:4,closingStateRank:64};
  expect(cgMedicalRelation(3,r)).toBe('earlier');expect(cgMedicalRelation(4,r)).toBe('within');expect(cgMedicalRelation(64,r)).toBe('within');expect(cgMedicalRelation(65,r)).toBe('later');
 });
});
