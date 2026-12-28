import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/gujarat-mds-2026-round1.json';
import {gujMdsR1Data,GUJ_MDS_R1_SUBJECTS,parseGujMdsR1,queryGujMdsR1} from '@/lib/gujarat-mds-round1-merit';
describe('Gujarat MDS R1 exact source Last Merit',()=>{
 it('preserves 113 rows, all 188 ordinary values and no conversion markers',()=>{
  expect(gujMdsR1Data.records).toHaveLength(113);expect(GUJ_MDS_R1_SUBJECTS).toHaveLength(9);
  const v=gujMdsR1Data.records.flatMap(r=>r.values);expect(v.filter(x=>x==='99999')).toHaveLength(0);expect(v.filter(x=>x!==null&&x!=='99999')).toHaveLength(188);expect(v.filter(x=>x!==null&&x.includes('.'))).toHaveLength(0);
 });
 it('all exact scopes partition the source slots with bounded result pages',()=>{
  let m=0,b=0,c=0;
  for(const subject of GUJ_MDS_R1_SUBJECTS)for(const quota of gujMdsR1Data.quotas)for(const category of gujMdsR1Data.categories){
   const q=queryGujMdsR1({subject,quota,category})!;m+=q.total;b+=q.blank;c+=q.conversions.length;
   let count=0;for(let p=1;p<=q.pages;p++){const rows=queryGujMdsR1({subject,quota,category,page:String(p)})!.rows;expect(rows.length).toBeLessThanOrEqual(24);expect(rows.every(r=>r.merit!=='99999')).toBe(true);count+=rows.length;}
   expect(count).toBe(q.total);
  }
  expect([m,b,c]).toEqual([188,1507,0]);
 });
 it('preserves literal merit strings and rejects category aliases and malformed input',()=>{
  expect(queryGujMdsR1({})!.rows.find(r=>r.collegeCode==='GD')?.merit).toBe('215');
  const q=queryGujMdsR1({category:'EWS'})!;
  expect(q.conversions).toHaveLength(0);
  expect(q.rows.find(r=>r.collegeCode==='AMRD')?.merit).toBe('64');
  const st=queryGujMdsR1({category:'ST'})!;
  expect(st.rows.find(r=>r.collegeCode==='GD')).toBeUndefined();
  expect(st.conversions.some(r=>r.collegeCode==='GD')).toBe(false);
  for(const f of [{quota:'AIQ'},{category:'UR'},{category:['OPEN','EWS']},{page:'0'},{page:'999'},{subject:'MD'}])expect(queryGujMdsR1(f)).toBeNull();
 });
 it('rejects modified data, metric or conversion count',()=>{
  for(const v of [{...raw,metric:'AIR'},{...raw,conversionMarkers:1},{...raw,records:raw.records.map(r=>({...r,values:r.values.map(v=>v==='215'?'99999':v)}))}])expect(()=>parseGujMdsR1(v)).toThrow();
 });
});
