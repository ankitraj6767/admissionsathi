import {describe,it,expect} from 'vitest';
import {josaaIiitGftiData,parseJosaaIiitGftiRanks} from '@/lib/josaa-iiit-gfti-ranks';
import {filterJosaaIiitGftiRows,DEFAULT_JOSAA_IIIT_GFTI_FILTERS,josaaIiitGftiOptions,packJosaaIiitGftiRows,unpackJosaaIiitGftiRows} from '@/lib/josaa-iiit-gfti-filters';
describe('Official JoSAA IIIT/GFTI CSE historical source evidence',()=>{
 it('preserves complete selected 248 pairs across two exact source types and 20 institute/campus names',()=>{
  expect(josaaIiitGftiData.records).toHaveLength(248);expect(josaaIiitGftiOptions(josaaIiitGftiData.records,'institute')).toHaveLength(20);expect(josaaIiitGftiOptions(josaaIiitGftiData.records,'quota')).toEqual(['AI','HS','OS']);
  expect(josaaIiitGftiData.records.filter(r=>r.scope==='IIIT')).toHaveLength(140);expect(josaaIiitGftiData.records.filter(r=>r.scope==='GFTI')).toHaveLength(108);
  expect(unpackJosaaIiitGftiRows(packJosaaIiitGftiRows(josaaIiitGftiData.records))).toEqual(josaaIiitGftiData.records);
 });
 it('keeps official type/campus and quota pools separate',()=>{
  const f={...DEFAULT_JOSAA_IIIT_GFTI_FILTERS,institute:'Indian Institute of Information Technology Bhagalpur'};
  expect(filterJosaaIiitGftiRows(josaaIiitGftiData.records,f)[0]).toMatchObject({sourceTableRow:1095,openingRankRaw:'23246',closingRankRaw:'48416',openingRankList:'Common Rank List'});
  expect(filterJosaaIiitGftiRows(josaaIiitGftiData.records,{...f,scope:'GFTI'})).toEqual([]);
  const g={...DEFAULT_JOSAA_IIIT_GFTI_FILTERS,scope:'GFTI' as const,institute:'Birla Institute of Technology, Patna Off-Campus'};
  expect(filterJosaaIiitGftiRows(josaaIiitGftiData.records,g)[0]).toMatchObject({sourceTableRow:1185,openingRankRaw:'47146',closingRankRaw:'59171'});
  expect(filterJosaaIiitGftiRows(josaaIiitGftiData.records,{...g,quota:'HS'})[0]).toMatchObject({sourceTableRow:1192,openingRankRaw:'59400',closingRankRaw:'75512'});
  expect(josaaIiitGftiData.records.filter(r=>r.seatType.endsWith(' (PwD)')).every(r=>r.openingRankList==='PwD category rank')).toBe(true);
 });
 it('rejects changed source scope, quota, source hash, rank, suffix or duplicate',()=>{
  for(const change of [(d:typeof josaaIiitGftiData)=>{d.records[0].scope='GFTI';},(d:typeof josaaIiitGftiData)=>{d.records[0].quota='HS';},(d:typeof josaaIiitGftiData)=>{d.sources[0].tableSha256='a'.repeat(64);},(d:typeof josaaIiitGftiData)=>{d.records[0].closingRankRaw+='P';},(d:typeof josaaIiitGftiData)=>{d.records[0].openingRankList='Category rank';},(d:typeof josaaIiitGftiData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(josaaIiitGftiData);change(d);expect(()=>parseJosaaIiitGftiRanks(d)).toThrow();}
 });
});
