import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/maharashtra-law-glc-2026-cutoffs.json';
import {LAW_GLC_SUMMARY,LAW_GLC_FACTS_HASH,parseGlcFacts,getGlcTable} from '@/lib/maharashtra-law-glc-historical-cutoffs';
import {LAW_GLC_DIVISIONS,LAW_GLC_ROUNDS,parseGlcScope,parseGlcCell,parseGlcRank,parseGlcScore,compareGlcCell} from '@/lib/maharashtra-law-glc-scope';
describe('GLC Mumbai exact 2026 aggregate cutoff evidence',()=>{
 it('pins full nine-table manifest and all visible cells, fails changed source value',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(LAW_GLC_FACTS_HASH);
  expect(LAW_GLC_SUMMARY).toMatchObject({tables:9,rows:81,cells:405,printed:150,blank:255,rankZero:1,positiveRanks:149});
  const changed=structuredClone(facts);changed.tables[0].rows[0][3]='99.7157637(MH - 176)';expect(()=>parseGlcFacts(changed)).toThrow('facts changed');
 });
 it('distinct division and round table labels and complete per-table cell counts',()=>{
  const counts:number[]=[];
  for(const division of LAW_GLC_DIVISIONS)for(const round of LAW_GLC_ROUNDS){
   const t=getGlcTable({division,round})!;
   expect(t.scope[3][0]).toBe(division);expect(t.scope[0][0]).toBe(round);expect(t.rows.every(r=>r.length===8)).toBe(true);counts.push(t.rows.length);
   expect(t.rows.every(r=>['OMS','NRI',division==='2401710112'?'MS':'MH'].includes(r[1]))).toBe(true);
  }
  expect(counts).toEqual([11,10,10,11,10,6,11,9,3]);
 });
 it('preserves rank-number renumbering evidence and literal MH zero but no comparison',()=>{
  const get=(round:'2'|'3')=>getGlcTable({division:'2401710112',round})!.rows.find(r=>r[1]==='MS'&&r[2]==='SC')![5];
  expect(get('2')).toBe('84.5432323(MH - 8269)');expect(get('3')).toBe('84.5432323(MH - 3540)');
  expect(parseGlcCell('99.2104067(MH - 0)')).toEqual({status:'printed',score:'99.2104067',rankPrefix:'MH',rank:0});
  expect(compareGlcCell('99.2104067(MH - 0)','NRI','rank','1',true)).toBeNull();
  expect(compareGlcCell('99.2104067(MH - 0)','NRI','score','99.2104067',true)).toBeNull();
  expect(compareGlcCell('--','MS','rank','1',true)).toBeNull();
 });
 it('malformed scope/rank/score fails closed and fixed-point preserves precision',()=>{
  expect(parseGlcScope({})).toEqual({division:'2401710112',round:'1'});
  expect(parseGlcScope({division:'24013',round:'1'})).toBeNull();expect(parseGlcScope({division:'2401710112',round:['1','2']})).toBeNull();expect(parseGlcScope({division:'2401710112',round:'4'})).toBeNull();
  for(const x of ['','0','-1','1.2','01','1e3','123x','1'.repeat(65)])expect(parseGlcRank(x)).toBeNull();
  for(const x of ['','-1','99.99999999','100.0000001','1e2','123x','1'.repeat(65)])expect(parseGlcScore(x)).toBeNull();
  expect(parseGlcScore('99.7157637')).toBe(997157637);
 });
 it('only numeric comparison in separately selected metric after confirmation',()=>{
  expect(compareGlcCell('99.7157637(MH - 175)','MS','rank','175',true)).toBe('equal');
  expect(compareGlcCell('99.7157637(MH - 175)','MS','rank','174',true)).toBe('lower');
  expect(compareGlcCell('99.7157637(MH - 175)','MS','score','99.7157638',true)).toBe('higher');
  expect(compareGlcCell('99.4156489(OMS - 56)','OMS','rank','56',false)).toBeNull();
 });
});
