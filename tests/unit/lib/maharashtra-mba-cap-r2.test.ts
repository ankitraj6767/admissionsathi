import {describe,it,expect} from 'vitest';
import facts from '../../../data/verified/maharashtra-mba-cap-r2-2026-open-stage1.json';
import {MH_MBA_SUMMARY,MH_MBA_FACTS_HASH,parseMhMbaCapFacts,getMhMbaPage} from '@/lib/maharashtra-mba-cap-r2';
import {MH_MBA_COUNTS,MH_MBA_POOLS,parseMhMbaScope,parseMhMbaMerit,parseMhMbaScore,compareMhMba,type MhMbaRow} from '@/lib/maharashtra-mba-cap-scope';
import {createHash} from 'node:crypto';
describe('Maharashtra MBA/MMS CAP II exact Stage-I aggregate',()=>{
 it('verifies exact digest, full reconciled counts and fails modified rank',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(MH_MBA_FACTS_HASH);
  expect(MH_MBA_SUMMARY).toMatchObject({records:648,choices:419,institutes:391,sourcePages:526,allChoices:429,allInstitutes:399,poolColumns:712,crossPoolExcluded:64});
  const changed=structuredClone(facts);changed.records[0].rank++;
  expect(()=>parseMhMbaCapFacts(changed)).toThrow('source facts changed');
 });
 it('exact separate source pools and bounded 24-row pages across all 648',()=>{
  for(const pool of MH_MBA_POOLS){
   const pages=Math.ceil(MH_MBA_COUNTS[pool]/24),rows:MhMbaRow[]=[];
   for(let page=1;page<=pages;page++){
    const r=getMhMbaPage({pool,page});
    expect(r.length).toBeLessThanOrEqual(24);
    expect(r.every(x=>x.category===pool)).toBe(true);rows.push(...r);
   }
   expect(rows).toHaveLength(MH_MBA_COUNTS[pool]);
   expect(new Set(rows.map(x=>x.choiceCode)).size).toBe(rows.length);
   expect(rows.every((x,i)=>i===0||x.rank>=rows[i-1].rank)).toBe(true);
  }
 });
 it('pins exact distinct HU/OHU and later Stage-I after Stage-IV',()=>{
  expect(facts.records.find(x=>x.choiceCode==='0100510110'&&x.category==='GOPENH')).toMatchObject({page:1,rank:11172,score:'78.7103947'});
  expect(facts.records.find(x=>x.choiceCode==='0100510110'&&x.category==='GOPENO')).toMatchObject({page:1,rank:13342,score:'74.1656205'});
  expect(facts.records.find(x=>x.page===6&&x.category==='GOPENS')).toMatchObject({rank:14984});
  expect(facts.records.some(x=>/[A-Z]$/.test(x.choiceCode))).toBe(true);
 });
 it('strict public pagination and exact score fixed-point parsing',()=>{
  expect(parseMhMbaScope({})).toEqual({pool:'GOPENS',page:1});
  expect(parseMhMbaScope({pool:'GOPENH',page:'13'})).toEqual({pool:'GOPENH',page:13});
  expect(parseMhMbaScope({pool:'GOPENS',page:'6'})).toBeNull();
  expect(parseMhMbaScope({pool:['GOPENS','GOPENH'],page:'1'})).toBeNull();
  expect(parseMhMbaScope({pool:'GOPENS',page:'01'})).toBeNull();
  for(const v of ['','0','-1','1.5','1e3','123abc','0'.repeat(65)])expect(parseMhMbaMerit(v)).toBeNull();
  for(const v of ['','-1','100.0000001','0.12345678','1e2','99x','9'.repeat(65)])expect(parseMhMbaScore(v)).toBeNull();
  expect(parseMhMbaScore('78.7103947')).toBe(787103947);expect(parseMhMbaScore('0')).toBe(0);
 });
 it('different merit and score metrics, equality and malformed inputs, no comparison without confirmation',()=>{
  const r=getMhMbaPage({pool:'GOPENS',page:1})[0];
  expect(compareMhMba(r,'merit',String(r.rank),true)).toBe('equal');
  expect(compareMhMba(r,'merit',String(r.rank+1),true)).toBe('higher');
  expect(compareMhMba(r,'score',r.score,true)).toBe('equal');
  expect(compareMhMba(r,'score','0',true)).toBe('lower');
  expect(compareMhMba(r,'score','100.1',true)).toBe('uncompared');
  expect(compareMhMba(r,'merit',String(r.rank),false)).toBe('uncompared');
 });
});
