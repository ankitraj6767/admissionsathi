import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/ipu-mbbs-2026-orcr.json';
import {ipuMbbsData,parseIpuMbbs,queryIpuMbbs} from '@/lib/ipu-mbbs-orcr-ranks';
describe('GGSIPU MBBS Code103 exact ORCR aggregate evidence',()=>{
 it('preserves full 96 rows, four separate rounds, 73 corroborated PDF endpoints and priorities',()=>{
  const d=ipuMbbsData;
  expect(d.records).toHaveLength(96);expect(d.tableCells).toBe(864);expect(d.pdfReconciledCells).toBe(141);
  expect([1,2,3,4].map(n=>d.records.filter(r=>r.round===n).length)).toEqual([25,23,25,23]);
  expect(d.records.filter(r=>r.pdfEvidence!==null)).toHaveLength(73);
  expect(d.records.filter(r=>r.pdfEvidence?.minAnnotation||r.pdfEvidence?.maxAnnotation)).toHaveLength(15);
  expect(d.records.find(r=>r.serial===17)).toMatchObject({round:1,category:'Open Defence',openingRank:193792,closingRank:796023,pdfEvidence:{printedMinRank:796023,printedMaxRank:193792,minAnnotation:'(II)',maxAnnotation:'(IV)'}});
  expect(d.records.filter(r=>r.round===4&&r.pdfEvidence!==null)).toHaveLength(0);
 });
 it('exact round/quota/category partition includes every row once',()=>{
  const keys=new Map(ipuMbbsData.records.map(r=>[JSON.stringify([r.round,r.quota,r.category]),{round:String(r.round),quota:r.quota,category:r.category}]));
  let total=0;
  for(const f of keys.values()){
   const q=queryIpuMbbs(f)!;total+=q.rows.length;
   expect(q.rows.every(r=>String(r.round)===f.round&&r.quota===f.quota&&r.category===f.category&&r.gender==='Both')).toBe(true);
  }
  expect(total).toBe(96);expect(queryIpuMbbs({})?.rows).toHaveLength(2);
  expect(queryIpuMbbs({round:'4'})?.document).toBeUndefined();
 });
 it('rejects inferred round/category/quota/gender aliases and repeated fields',()=>{
  for(const f of [{round:'stray'},{round:['1','2']},{quota:'AIQ'},{category:'UR'},{gender:'Female'},{category:['Open','SC']}])expect(queryIpuMbbs(f)).toBeNull();
 });
 it('fails closed on changed ranks, PDF literal priority annotations or inferred labels',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map(r=>r.serial===17?{...r,...v}:r)});
  const pdf=raw.records.find(r=>r.serial===17)!.pdfEvidence!;
  for(const v of [{...raw,metric:'AIR'},patch({openingRank:193793}),patch({pdfEvidence:{...pdf,minAnnotation:'(IV)'}}),patch({pdfEvidence:{...pdf,printedMinRank:193792,printedMaxRank:796023}}),patch({quota:'AIQ'}),{...raw,source:'https://example.com/'}])expect(()=>parseIpuMbbs(v)).toThrow();
 });
});
