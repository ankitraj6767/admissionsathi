import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/gujarat-mds-2026-round2.json';
import {gujMdsR2Data,GUJ_MDS_R2_SUBJECTS,parseGujMdsR2,queryGujMdsR2} from '@/lib/gujarat-mds-round2-merit';
describe('Gujarat MDS R2 exact source Last Merit',()=>{
 it('preserves 115 rows, all 194 ordinary values and no conversion markers',()=>{
  expect(gujMdsR2Data.records).toHaveLength(115);expect(GUJ_MDS_R2_SUBJECTS).toHaveLength(9);
  const v=gujMdsR2Data.records.flatMap(r=>r.values);expect(v.filter(x=>x==='99999')).toHaveLength(0);expect(v.filter(x=>x!==null&&x!=='99999')).toHaveLength(194);expect(v.filter(x=>x!==null&&x.includes('.'))).toHaveLength(1);
 });
 it('all exact scopes partition the source slots with bounded result pages',()=>{
  let m=0,b=0,c=0;
  for(const subject of GUJ_MDS_R2_SUBJECTS)for(const quota of gujMdsR2Data.quotas)for(const category of gujMdsR2Data.categories){
   const q=queryGujMdsR2({subject,quota,category})!;m+=q.total;b+=q.blank;c+=q.conversions.length;
   let count=0;for(let p=1;p<=q.pages;p++){const rows=queryGujMdsR2({subject,quota,category,page:String(p)})!.rows;expect(rows.length).toBeLessThanOrEqual(24);expect(rows.every(r=>r.merit!=='99999')).toBe(true);count+=rows.length;}
   expect(count).toBe(q.total);
  }
  expect([m,b,c]).toEqual([194,1531,0]);
 });
 it('preserves decimal strings and rejects category aliases and malformed input',()=>{
  expect(queryGujMdsR2({})!.rows.find(r=>r.collegeCode==='AMCD-NQ')?.merit).toBe('0.5');
  const q=queryGujMdsR2({category:'EWS'})!;
  expect(q.conversions).toHaveLength(0);
  expect(q.rows.find(r=>r.collegeCode==='AMRD')?.merit).toBe('64');
  const st=queryGujMdsR2({category:'ST'})!;
  expect(st.rows.find(r=>r.collegeCode==='GD')).toBeUndefined();
  expect(st.conversions.some(r=>r.collegeCode==='GD')).toBe(false);
  for(const f of [{quota:'AIQ'},{category:'UR'},{category:['OPEN','EWS']},{page:'0'},{page:'999'},{subject:'MD'}])expect(queryGujMdsR2(f)).toBeNull();
 });
 it('rejects modified data, metric or conversion count',()=>{
  for(const v of [{...raw,metric:'AIR'},{...raw,conversionMarkers:1},{...raw,records:raw.records.map(r=>({...r,values:r.values.map(v=>v==='0.5'?'99999':v)}))}])expect(()=>parseGujMdsR2(v)).toThrow();
 });
});
