import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/mp-dte-2025-round2-full-ranks.json';
import {MP_DTE_FULL_FACTS_HASH,MP_DTE_FULL_SUMMARY,MP_DTE_FULL_OPTIONS,getMpDteFullPage} from '@/lib/mp-dte-full-2025-historical-ranks';
import {parseMpDteFullScope,mpDteFullHref,MP_DTE_FULL_PATH} from '@/lib/mp-dte-full-2025-scope';
describe('MP DTE full 2025 aggregate evidence',()=>{
 it('pins 2794 exact records and validates corrected subset, literal denominators',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(MP_DTE_FULL_FACTS_HASH);
  expect(MP_DTE_FULL_SUMMARY).toMatchObject({records:2794,cells:33528,pages:71,institutes:126,branches:56,subsetExact:103,totalAllotted:9355,fwY:358,fwN:2436,nationalBlank:2794,domicileBlank:1600,domicileY:1042,domicileAI:145,domicileN:7});
 });
 it('all exact serials through bounded page navigation and source correction',()=>{
  const pages=Array.from({length:117},(_,i)=>getMpDteFullPage({institute:'',branch:'',page:i+1})!);expect(pages[0].rows).toHaveLength(24);expect(pages[116].rows).toHaveLength(10);const rows=pages.flatMap(p=>p.rows);expect(rows.map(r=>r[1])).toEqual(Array.from({length:2794},(_,i)=>i+1));expect(rows[760]).toEqual([19,761,'Jabalpur Engineering College, Jabalpur, (JEC) (1947)','GOVT','Y','AIAIDS','',86060,86060,'OBC/X/M','FW/OP','Y',1]);expect(getMpDteFullPage({institute:'',branch:'',page:118})).toBeNull();
 });
 it('exact public label filtering, no widening malformed rank or query',()=>{
  const institute='Jabalpur Engineering College, Jabalpur, (JEC) (1947)',branch='AIAIDS',scope=parseMpDteFullScope({institute,branch},MP_DTE_FULL_OPTIONS.institutes,MP_DTE_FULL_OPTIONS.branches)!;expect(scope).toEqual({institute,branch,page:1});
  const result=getMpDteFullPage(scope)!;expect(result.rows.every(r=>r[2]===institute&&r[5]===branch)).toBe(true);expect(result.rows.some(r=>r[1]===761)).toBe(true);expect(mpDteFullHref({...scope,page:1})).toContain(MP_DTE_FULL_PATH+'?institute=');
  for(const q of [{institute:'JEC'},{branch:'AI'+'unknown'},{page:['1','2']},{page:'0'},{page:'118'},{rank:'100'}])expect(parseMpDteFullScope(q,MP_DTE_FULL_OPTIONS.institutes,MP_DTE_FULL_OPTIONS.branches)).toBeNull();
 });
});
