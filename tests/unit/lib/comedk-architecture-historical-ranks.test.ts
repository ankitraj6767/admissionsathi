import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/comedk-architecture-2026-ranks.json';
import {ARCH_SUMMARY,ARCH_FACTS_HASH,parseArchFacts,getArchRows} from '@/lib/comedk-architecture-historical-ranks';
import {ARCH_VIEWS,ARCH_BRANCHES,parseArchScope,parseArchRank,archRankComparison,archRankList} from '@/lib/comedk-architecture-scope';
describe('COMEDK 2026 architecture counselling rank facts',()=>{
 it('pins exact aggregate manifest and counts incl all blanks',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(ARCH_FACTS_HASH);
  expect(ARCH_SUMMARY).toMatchObject({schools:19,cells:380,numeric:59,blank:321,sourcePages:5});
  const changed=structuredClone(facts);changed.cells[0][4]=1;expect(()=>parseArchFacts(changed)).toThrow('facts changed');
 });
 it('every actual round/category ×branch includes 19 exact cells; missing category is not substituted',()=>{
  const totals:Record<string,number>={};
  for(const v of ARCH_VIEWS){
   totals[v]=0;
   for(const branch of ARCH_BRANCHES){
    const rows=getArchRows({view:v,branch});expect(rows).toHaveLength(19);
    expect(new Set(rows.map(r=>r.collegeCode)).size).toBe(19);
    totals[v]+=rows.filter(r=>r.current.rank!==null).length;
   }
  }
  expect(totals).toEqual({'r1-gm':22,'r1-kkr':8,'r2-kkr':4,'r3-gm':17,'r4-gm':8});
 });
 it('only exact paired same-category rank changes and no blank-based changes',()=>{
  for(const [view,n,higher,equal] of [['r2-kkr',4,3,1],['r3-gm',17,17,0],['r4-gm',8,8,0]] as const){
   const pair=ARCH_BRANCHES.flatMap(branch=>getArchRows({view,branch})).filter(x=>x.current.rank!==null&&x.prior?.rank!=null);
   expect(pair).toHaveLength(n);expect(pair.filter(x=>x.current.rank!>x.prior!.rank!).length).toBe(higher);expect(pair.filter(x=>x.current.rank===x.prior!.rank).length).toBe(equal);
  }
  expect(getArchRows({view:'r4-gm',branch:'AT'}).find(x=>x.collegeCode==='E002')).toMatchObject({current:{rank:737,page:1},prior:{rank:288,page:1}});
  expect(getArchRows({view:'r4-gm',branch:'BP'}).every(x=>x.current.rank===null)).toBe(true);
 });
 it('exact scope and strict local rank, separate planning and design lists',()=>{
  expect(parseArchScope({})).toEqual({view:'r1-gm',branch:'AT'});
  expect(parseArchScope({view:'r2-gm',branch:'AT'})).toBeNull();expect(parseArchScope({view:'r4-kkr',branch:'AT'})).toBeNull();
  expect(parseArchScope({view:'r1-gm',branch:'BIN'})).toBeNull();expect(parseArchScope({view:'r1-gm',branch:['AT','BP']})).toBeNull();
  expect(archRankList('BP')).toMatch(/Paper 2B/);expect(archRankList('BI')).toMatch(/Paper 2A/);
  for(const v of ['','0','-1','1.2','1e3','123x','01','1'.repeat(65)])expect(parseArchRank(v)).toBeNull();
  expect(parseArchRank('737')).toBe(737);
 });
 it('blank never a numerical rank; confirmation required',()=>{
  const x=getArchRows({view:'r4-gm',branch:'AT'}).find(x=>x.collegeCode==='E002')!.current;
  expect(archRankComparison(x,737,true)).toBe('equal');expect(archRankComparison(x,736,true)).toBe('lower');expect(archRankComparison(x,738,true)).toBe('higher');
  expect(archRankComparison(x,737,false)).toBe('uncompared');expect(archRankComparison({...x,rank:null},737,true)).toBe('not-reported');
 });
});
