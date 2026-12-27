import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/comedk-2026-engineering-cutoffs.json';
import {COMEDK_SUMMARY,COMEDK_FACTS_HASH,COMEDK_BRANCH_OPTIONS,parseComedkFacts,comedkBranchCounts,comedkPage} from '@/lib/comedk-historical-cutoffs';
import {COMEDK_MODES,parseComedkScope,parseComedkRank,compareComedkRank} from '@/lib/comedk-cutoff-scope';
describe('COMEDK 2026 exact aggregate cutoffs',()=>{
 it('pins official digest, exact matrix denominators and missingness',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(COMEDK_FACTS_HASH);
  expect(COMEDK_SUMMARY).toMatchObject({sourceRows:1559,colleges:151,branches:76,gm1:877,gm4:368,kkr1:314,paired:299,r1NoR4:509,labelMismatch:69,higher:275,lower:24,equal:0,blanks1:21761,blanks4:11108});
  const changed=structuredClone(facts);changed.records[0][4]=1;expect(()=>parseComedkFacts(changed)).toThrow('source facts changed');
 });
 it('partitions all four source modes across every branch, no KKR substitution, bounded pages',()=>{
  const actual:Record<string,number>={};
  for(const mode of COMEDK_MODES){actual[mode]=0;
   for(const {code:branch} of COMEDK_BRANCH_OPTIONS){
    const first=comedkPage({mode,branch,page:1})!;
    actual[mode]+=first.total;
    let count=0;
    for(let page=1;page<=first.pages;page++){
     const x=comedkPage({mode,branch,page})!;
     expect(x.rows.length).toBeLessThanOrEqual(24);count+=x.rows.length;
     for(const row of x.rows){
      expect(row.branchCode).toBe(branch);
      if(mode==='gm-movement')expect(row.r1&&row.r4&&row.category==='GM').toBe(true);
      if(mode==='kkr-r1')expect(row.r1!==null&&row.r4===null&&row.category==='KKR').toBe(true);
     }
    }
    expect(count).toBe(first.total);
   }
  }
  expect(actual).toEqual({'gm-movement':299,'gm-r1':877,'gm-r4':368,'kkr-r1':314});
 });
 it('strict public source scope, no rank URL and no invalid local input prefix',()=>{
  const branches=COMEDK_BRANCH_OPTIONS.map(x=>x.code);
  expect(parseComedkScope({},branches)).toEqual({mode:'gm-movement',branch:'CS',page:1});
  expect(parseComedkScope({mode:'kkr-r1',branch:'CS',page:'1'},branches)).toEqual({mode:'kkr-r1',branch:'CS',page:1});
  for(const q of [{mode:'kkr-r4',branch:'CS',page:'1'},{mode:['gm-r1','gm-r4'],branch:'CS',page:'1'},{mode:'gm-r1',branch:'cs',page:'1'},{mode:'gm-r1',branch:'CS',page:'01'},{mode:'gm-r1',branch:'CS',page:'1',rank:'100'}])expect(parseComedkScope(q,branches)).toBeNull();
  for(const x of ['','0','-1','1.2','1e3','01','123x','1'.repeat(65)])expect(parseComedkRank(x)).toBeNull();
  expect(parseComedkRank('109194')).toBe(109194);
 });
 it('branch label disagreement abstains from movement while preserving both literal source modes',()=>{
  const c=comedkBranchCounts('EC');expect(c.paired).toBe(0);expect(c.gm4).toBeGreaterThan(0);expect(c.labelMismatch).toBe(c.gm4);
  const one=comedkPage({mode:'gm-r1',branch:'EC',page:1})!.rows[0],four=comedkPage({mode:'gm-r4',branch:'EC',page:1})!.rows[0];
  expect(one.branch).not.toBe(four.branch);expect(one.r1).not.toBeNull();expect(four.r4).not.toBeNull();
 });
 it('numerical rank comparison requires same-scope confirmation',()=>{
  const r=comedkPage({mode:'gm-movement',branch:'CS',page:1})!.rows[0];
  expect(compareComedkRank(r.r4,r.r4!.rank,true)).toBe('equal');
  expect(compareComedkRank(r.r4,r.r4!.rank+1,true)).toBe('higher');
  expect(compareComedkRank(r.r4,r.r4!.rank-1,true)).toBe('lower');
  expect(compareComedkRank(r.r4,r.r4!.rank,false)).toBe('uncompared');
  expect(compareComedkRank(null,r.r4!.rank,true)).toBe('uncompared');
 });
});
