import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import facts from '../../../data/verified/mp-dte-mba-2025-r2-ranks.json';
import {MP_MBA_SUMMARY,MP_MBA_FACTS_HASH,getMpMbaPage} from '@/lib/mp-mba-r2';
import {MP_MBA_PAGES,parseMpMbaPage,parseMpMbaRank,compareMpMbaRank} from '@/lib/mp-mba-r2-scope';
describe('MP DTE MBA source 2025',()=>{
 it('pins full aggregate source and distinct literal scopes',()=>{
  expect(createHash('sha256').update(JSON.stringify(facts)+'\n').digest('hex')).toBe(MP_MBA_FACTS_HASH);
  expect(MP_MBA_SUMMARY).toMatchObject({records:198,sourcePages:8,institutes:46,branches:13,total:609,blank:135,y:55,ai:8,fwY:56,fwN:142,publishedOn:'2025-07-28'});
  expect(Array.from({length:8},(_,i)=>facts.rows.filter(r=>r[0]===i+1).length)).toEqual([36,26,23,27,23,29,23,11]);
 });
 it('returns 198 contiguous exact rows under bounded page navigation',()=>{
  const pages=Array.from({length:MP_MBA_PAGES},(_,i)=>getMpMbaPage(i+1));expect(pages.map(p=>p.length)).toEqual([24,24,24,24,24,24,24,24,6]);expect(pages.flat().map(r=>r[1])).toEqual(Array.from({length:198},(_,i)=>i+1));expect(getMpMbaPage(10)).toEqual([]);
  expect(pages[0][0]).toEqual([1,1,'Acropolis Faculty of Management & Research, Indore','Private','N','MBA',589,589,'EWS/X/F','EWS','',1]);
  expect(pages[8][5][1]).toBe(198);
 });
 it('accepts only one bounded page and whole positive rank',()=>{
  expect(parseMpMbaPage({})).toBe(1);expect(parseMpMbaPage({page:'9'})).toBe(9);
  for(const params of [{page:['1','2']},{page:'0'},{page:'10'},{page:'01'},{rank:'589'},{page:'1e0'}])expect(parseMpMbaPage(params)).toBeNull();
  for(const x of ['','0','-1','10.1','001','1e3',' 1','123abc','123456789'])expect(parseMpMbaRank(x)).toBeNull();
 });
 it('numerical inclusive range only with confirmation',()=>{
  const row=getMpMbaPage(1)[0];expect(compareMpMbaRank(row,'589',false)).toBeNull();expect(compareMpMbaRank(undefined,'589',true)).toBeNull();expect(compareMpMbaRank(row,'589',true)).toBe('within');expect(compareMpMbaRank(row,'588',true)).toBe('below');expect(compareMpMbaRank(row,'590',true)).toBe('above');expect(compareMpMbaRank(row,'589x',true)).toBeNull();
 });
});
