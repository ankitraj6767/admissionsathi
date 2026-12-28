import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/gujarat-pg-2026-round2.json';
import {gujPgR2Data,GUJ_PG_R2_SUBJECTS,parseGujPgR2,queryGujPgR2} from '@/lib/gujarat-pg-round2-merit';
describe('Gujarat PG R2 exact source Last Merit',()=>{
 it('preserves 761 rows, 1931 agreed values, 5 disputes and 55 separate PWD values',()=>{
  expect(gujPgR2Data.records).toHaveLength(761);expect(GUJ_PG_R2_SUBJECTS).toHaveLength(28);
  expect(gujPgR2Data.records.flatMap(r=>r.values).filter(v=>v!==null)).toHaveLength(1931);
  expect(gujPgR2Data.disagreements).toHaveLength(5);expect(gujPgR2Data.disagreements[0]).toMatchObject({collegeCode:'GMED',visible:'166.5',poppler:'1166.5'});
  expect(gujPgR2Data.pwd[0].values.slice(0,5)).toEqual(['4.0','0.0','0.0','0.0','0.0']);
 });
 it('all exact scopes partition all values, blanks and disputes with bounded pagination',()=>{
  let m=0,b=0,x=0;
  for(const subject of GUJ_PG_R2_SUBJECTS)for(const quota of gujPgR2Data.quotas)for(const category of gujPgR2Data.categories){
   const q=queryGujPgR2({subject,quota,category})!;m+=q.total;b+=q.blank;x+=q.disputed.length;
   let count=0;for(let p=1;p<=q.pages;p++){const rows=queryGujPgR2({subject,quota,category,page:String(p)})!.rows;expect(rows.length).toBeLessThanOrEqual(24);count+=rows.length;}
   expect(count).toBe(q.total);
  }
  expect([m,b,x]).toEqual([1931,9479,5]);
 });
 it('withholds disputed cells, retains other decimal values, rejects rank/category aliases and malformed page',()=>{
  const q=queryGujPgR2({subject:'Community Medicine',category:'SE'})!;
  expect(q.disputed).toHaveLength(2);expect(q.rows.some(r=>r.collegeCode==='GMED')).toBe(false);
  expect(gujPgR2Data.records.flatMap(r=>r.values)).toContain('3585.7');
  for(const f of [{quota:'AIQ'},{category:'UR'},{category:['OPEN','EWS']},{page:'0'},{page:'999'},{subject:'MD'}])expect(queryGujPgR2(f)).toBeNull();
 });
 it('rejects changes to literal metric, values, PWD zero and disputed extraction',()=>{
  for(const v of [{...raw,metric:'AIR'},{...raw,disagreements:raw.disagreements.map(x=>({...x,visible:x.poppler}))},{...raw,pwd:raw.pwd.map(r=>({...r,values:r.values.map(v=>v==='0.0'?null:v)}))},{...raw,records:raw.records.map(r=>r.collegeCode==='GMED'&&r.subject==='Community Medicine'?{...r,values:r.values.map((v,i)=>i===4?'1166.5':v)}:r)}])expect(()=>parseGujPgR2(v)).toThrow();
 });
});
