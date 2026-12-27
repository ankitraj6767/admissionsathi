import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import data from '../../../data/verified/kerala-llb-2026-last-ranks.json';
import {KERALA_LLB_FACTS_HASH,KERALA_LLB_SUMMARY,getKeralaLlbPage} from '@/lib/kerala-llb-2026-historical-ranks';
import {KERALA_LLB_SOURCES,KERALA_LLB_COUNTS,parseKeralaLlbScope} from '@/lib/kerala-llb-2026-scope';
describe('Kerala LL.B. four 2026 source scopes',()=>{
 it('pins all source tables and source denominators',()=>{
  expect(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')).toBe(KERALA_LLB_FACTS_HASH);
  expect(KERALA_LLB_SUMMARY).toMatchObject({records:172,cells:2924,pages:14,sources:4,numeric:1169,dash:1067,other:68,otherBlank:156,blankName:2,blankProgramme:2});
  expect(KERALA_LLB_SOURCES.map(source=>{const r=getKeralaLlbPage({source,page:1})!;return [r.count,r.numeric,r.dash,r.other];})).toEqual([[24,197,115,17],[24,176,136,17],[62,432,374,17],[62,364,442,17]]);
 });
 it('separate provisional phase and exact blank source labels',()=>{
  const p=getKeralaLlbPage({source:'5-1',page:1})!;expect(p.phase).toBe('First Phase Allotment (Provisional)');
  for(const source of ['3-1','3-2'] as const){const r=getKeralaLlbPage({source,page:1})!.rows.find(r=>r[3]==='CPL');expect(r?.slice(0,6)).toEqual([1,11,'Three-Year LL.B.','CPL','','S']);}
  for(const source of ['5-1','5-2'] as const){const rows=[1,2,3].flatMap(page=>getKeralaLlbPage({source,page})!.rows);const r=rows.find(r=>r[2]==='');expect(r?.[0]).toBe(4);expect(r?.[1]).toBe(14);expect(r?.[3]).toBe('PKL');}
 });
 it('bounded source scope and malformed query withheld',()=>{
  expect(parseKeralaLlbScope({})).toEqual({source:'3-2',page:1});
  for(const source of KERALA_LLB_SOURCES){const pages=Array.from({length:Math.ceil(KERALA_LLB_COUNTS[source]/24)},(_,i)=>getKeralaLlbPage({source,page:i+1})!);expect(pages.flatMap(p=>p.rows)).toHaveLength(KERALA_LLB_COUNTS[source]);}
  for(const q of [{source:'3-2',page:'2'},{source:'5-1',page:'4'},{source:'5-1',page:['1','2']},{source:'pg',page:'1'},{source:'5-2',page:'01'},{source:'5-2',page:'1',rank:'123'}])expect(parseKeralaLlbScope(q)).toBeNull();
 });
});
