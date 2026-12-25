import {describe,it,expect} from 'vitest';
import {uceedBdesData,parseUceedBdesCutoffs,filterUceedBdesRows,DEFAULT_UCEED_BDES_FILTERS,uceedBdesOptions,UCEED_BDES_PDF} from '@/lib/uceed-bdes-cutoffs';
describe('UCEED official historical rank evidence',()=>{
 it('preserves all 235 pairs and five distinct round sources',()=>{
  expect(uceedBdesData.records).toHaveLength(235);expect(uceedBdesOptions(uceedBdesData.records,'institute')).toHaveLength(7);
  for(let r=1;r<=5;r++)expect(uceedBdesData.records.filter(x=>x.round===r)).toHaveLength(47);
  expect(uceedBdesData.sources[4].url+'#page=4').toBe(UCEED_BDES_PDF(5));
 });
 it('preserves AIR, category and within-category PwD values separately',()=>{
  const rows=uceedBdesData.records,f={...DEFAULT_UCEED_BDES_FILTERS,institute:'IIITDM Jabalpur'};
  expect(filterUceedBdesRows(rows,f)[0]).toMatchObject({openingRank:99,closingRank:171,rankKind:'All India Rank (AIR)'});
  expect(filterUceedBdesRows(rows,{...f,round:1})[0]).toMatchObject({openingRank:91,closingRank:142});
  expect(filterUceedBdesRows(rows,{...f,category:'OBC-NCL'})[0]).toMatchObject({openingRank:58,closingRank:86,rankKind:'Respective category rank'});
  expect(filterUceedBdesRows(rows,{...f,category:'Open-PwD'})[0]).toMatchObject({openingRank:19,closingRank:19,rankKind:'PwD rank within respective category'});
  expect(filterUceedBdesRows(rows,{...f,category:'FN'})).toEqual([]);
 });
 it('rejects altered source pins, labels, ranks, round and duplicate rows',()=>{
  for(const change of [(d:typeof uceedBdesData)=>{d.sources[0].sha256='a'.repeat(64);},(d:typeof uceedBdesData)=>{d.records[0].rankKind='Respective category rank';},(d:typeof uceedBdesData)=>{d.records[0].openingRank=2;},(d:typeof uceedBdesData)=>{d.records[0].round=2;},(d:typeof uceedBdesData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(uceedBdesData);change(d);expect(()=>parseUceedBdesCutoffs(d)).toThrow();}
 });
});
