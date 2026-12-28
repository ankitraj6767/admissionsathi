import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/gujarat-pg-2026-round1.json';
import {gujPgR1Data,GUJ_PG_R1_SUBJECTS,parseGujPgR1,queryGujPgR1} from '@/lib/gujarat-pg-round1-merit';
describe('Gujarat PG R1 exact source Last Merit',()=>{
 it('preserves 689 rows, 1765 agreed values, 2 disputes and 50 separate PWD values',()=>{
  expect(gujPgR1Data.records).toHaveLength(689);expect(GUJ_PG_R1_SUBJECTS).toHaveLength(28);
  expect(gujPgR1Data.records.flatMap(r=>r.values).filter(v=>v!==null)).toHaveLength(1765);
  expect(gujPgR1Data.disagreements).toEqual([expect.objectContaining({collegeCode:'ANAMED',visible:'091.5',poppler:'1091.5'}),expect.objectContaining({collegeCode:'VISMED',visible:'004.5',poppler:'1004.5'})]);
  expect(gujPgR1Data.pwd[0].values.slice(0,5)).toEqual(['4.0','0.0','0.0','0.0','0.0']);
 });
 it('all exact scopes partition all values, blanks and disputes with bounded pagination',()=>{
  let m=0,b=0,x=0;
  for(const subject of GUJ_PG_R1_SUBJECTS)for(const quota of gujPgR1Data.quotas)for(const category of gujPgR1Data.categories){
   const q=queryGujPgR1({subject,quota,category})!;m+=q.total;b+=q.blank;x+=q.disputed.length;
   let count=0;for(let p=1;p<=q.pages;p++){const rows=queryGujPgR1({subject,quota,category,page:String(p)})!.rows;expect(rows.length).toBeLessThanOrEqual(24);count+=rows.length;}
   expect(count).toBe(q.total);
  }
  expect([m,b,x]).toEqual([1765,8568,2]);
 });
 it('withholds disputed cells, retains other decimal values, rejects rank/category aliases and malformed page',()=>{
  const q=queryGujPgR1({subject:'Community Medicine',category:'EWS'})!;
  expect(q.disputed).toHaveLength(1);expect(q.rows.some(r=>r.collegeCode==='ANAMED')).toBe(false);
  expect(gujPgR1Data.records.flatMap(r=>r.values)).toContain('112.5');
  for(const f of [{quota:'AIQ'},{category:'UR'},{category:['OPEN','EWS']},{page:'0'},{page:'999'},{subject:'MD'}])expect(queryGujPgR1(f)).toBeNull();
 });
 it('rejects changes to literal metric, values, PWD zero and disputed extraction',()=>{
  for(const v of [{...raw,metric:'AIR'},{...raw,disagreements:raw.disagreements.map(x=>({...x,visible:x.poppler}))},{...raw,pwd:raw.pwd.map(r=>({...r,values:r.values.map(v=>v==='0.0'?null:v)}))},{...raw,records:raw.records.map(r=>r.collegeCode==='ANAMED'&&r.subject==='Community Medicine'?{...r,values:r.values.map((v,i)=>i===1?'1091.5':v)}:r)}])expect(()=>parseGujPgR1(v)).toThrow();
 });
});
