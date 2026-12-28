import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/ipu-ayush-2026-ranks.json';
import {ipuAyushData,parseIpuAyush,queryIpuAyush} from '@/lib/ipu-ayush-ranks';
describe('GGSIPU AYUSH aggregate PDFs',()=>{
 it('preserves all 20 pairs and 104 cells across three exact programme-round PDFs',()=>{
  expect(ipuAyushData.documents.map(d=>[d.programme,d.round,d.recordCount,d.reconciledCells])).toEqual([['BAMS',2,8,40],['BHMS',1,6,32],['BHMS',3,6,32]]);
  expect(ipuAyushData.records.filter(r=>r.minAnnotation||r.maxAnnotation)).toHaveLength(5);
  expect(ipuAyushData.records.filter(r=>r.minRank>r.maxRank)).toEqual([expect.objectContaining({programme:'BAMS',round:2,code:'OPDFHS',minRank:872106,maxRank:103929,minAnnotation:'V(x)',maxAnnotation:'(VI)'})]);
 });
 it('partitions all exact programme-round/category records and preserves literal legends',()=>{
  let count=0;
  for(const d of ipuAyushData.documents){const q=queryIpuAyush({programme:d.programme,round:String(d.round)})!;for(const c of q.codes){const r=queryIpuAyush({programme:d.programme,round:String(d.round),code:c.code})!;expect(r.rows).toHaveLength(1);expect(r.rows[0]).toMatchObject({programme:d.programme,round:d.round,code:c.code,legend:c.legend});count++;}}
  expect(count).toBe(20);expect(queryIpuAyush({})?.rows).toHaveLength(8);
 });
 it('rejects missing rounds, aliases and repeated values',()=>{
  for(const f of [{programme:'BAMS',round:'1'},{programme:'BHMS',round:'2'},{round:'stray'},{programme:['BAMS','BHMS']},{programme:'BHMS',code:'BCDFHS'},{code:'Open'},{code:['OPNOHS','SCNOHS']}])expect(queryIpuAyush(f)).toBeNull();
 });
 it('rejects modified rank, annotation, legend or rank metric',()=>{
  const patch=(v:Record<string,unknown>)=>({...raw,records:raw.records.map(r=>r.programme==='BAMS'&&r.code==='OPDFHS'?{...r,...v}:r)});
  for(const v of [{...raw,metric:'AIR'},patch({minRank:103929}),patch({minAnnotation:''}),patch({legend:'Open Defence'}),{...raw,documents:raw.documents.map(d=>({...d,source:'https://example.org'}))}])expect(()=>parseIpuAyush(v)).toThrow();
 });
});
