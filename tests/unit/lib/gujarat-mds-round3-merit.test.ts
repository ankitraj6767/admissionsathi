import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/gujarat-mds-2026-round3.json';
import {gujMdsR3Data,GUJ_MDS_R3_SUBJECTS,parseGujMdsR3,queryGujMdsR3} from '@/lib/gujarat-mds-round3-merit';
describe('Gujarat MDS R3 exact source Last Merit',()=>{
 it('preserves 123 rows and separates 45 conversion markers from 203 ordinary values',()=>{
  expect(gujMdsR3Data.records).toHaveLength(123);expect(GUJ_MDS_R3_SUBJECTS).toHaveLength(9);
  const v=gujMdsR3Data.records.flatMap(r=>r.values);expect(v.filter(x=>x==='99999')).toHaveLength(45);expect(v.filter(x=>x!==null&&x!=='99999')).toHaveLength(203);expect(v.filter(x=>x!==null&&x.includes('.'))).toHaveLength(7);
 });
 it('all exact scopes partition the source slots with bounded result pages',()=>{
  let m=0,b=0,c=0;
  for(const subject of GUJ_MDS_R3_SUBJECTS)for(const quota of gujMdsR3Data.quotas)for(const category of gujMdsR3Data.categories){
   const q=queryGujMdsR3({subject,quota,category})!;m+=q.total;b+=q.blank;c+=q.conversions.length;
   let count=0;for(let p=1;p<=q.pages;p++){const rows=queryGujMdsR3({subject,quota,category,page:String(p)})!.rows;expect(rows.length).toBeLessThanOrEqual(24);expect(rows.every(r=>r.merit!=='99999')).toBe(true);count+=rows.length;}
   expect(count).toBe(q.total);
  }
  expect([m,b,c]).toEqual([203,1597,45]);
 });
 it('preserves decimal strings and rejects category aliases and malformed input',()=>{
  expect(queryGujMdsR3({})!.rows.find(r=>r.collegeCode==='AMCD-NQ')?.merit).toBe('0.5');
  const q=queryGujMdsR3({category:'EWS'})!;
  expect(q.conversions).toContainEqual({collegeCode:'AMRD',governmentMarker:false,page:1});
  expect(q.rows.some(r=>r.collegeCode==='AMRD')).toBe(false);
  const st=queryGujMdsR3({category:'ST'})!;
  expect(st.rows.find(r=>r.collegeCode==='GD')?.merit).toBe('22');
  expect(st.conversions.some(r=>r.collegeCode==='GD')).toBe(false);
  for(const f of [{quota:'AIQ'},{category:'UR'},{category:['OPEN','EWS']},{page:'0'},{page:'999'},{subject:'MD'}])expect(queryGujMdsR3(f)).toBeNull();
 });
 it('rejects modified data, metric or conversion count',()=>{
  for(const v of [{...raw,metric:'AIR'},{...raw,conversionMarkers:0},{...raw,records:raw.records.map(r=>({...r,values:r.values.map(v=>v==='99999'?'99998':v)}))}])expect(()=>parseGujMdsR3(v)).toThrow();
 });
});
