import {describe,it,expect} from 'vitest';
import iiit from '../../../data/verified/josaa-2026-round5-iiit-other-programmes.json';
import gfti from '../../../data/verified/josaa-2026-round5-gfti-other-programmes.json';
import {josaaIiitGftiData,josaaIiitGftiCseData,parseJosaaIiitGftiRanks,parseJosaaIiitGftiSupplement} from '@/lib/josaa-iiit-gfti-ranks';
import {filterJosaaIiitGftiRows,DEFAULT_JOSAA_IIIT_GFTI_FILTERS,josaaIiitGftiOptions,packJosaaIiitGftiRows,unpackJosaaIiitGftiRows} from '@/lib/josaa-iiit-gfti-filters';
describe('Official JoSAA IIIT/GFTI CSE historical source evidence',()=>{
 it('preserves 568 pairs preserving 248 original CSE pairs across two exact source types and 20 institute/campus names',()=>{
  expect(josaaIiitGftiData.records).toHaveLength(568);expect(josaaIiitGftiOptions(josaaIiitGftiData.records,'institute')).toHaveLength(20);expect(josaaIiitGftiOptions(josaaIiitGftiData.records,'quota')).toEqual(['AI','HS','OS']);
  expect(josaaIiitGftiData.records.filter(r=>r.scope==='IIIT')).toHaveLength(286);expect(josaaIiitGftiData.records.filter(r=>r.scope==='GFTI')).toHaveLength(282);
  expect(josaaIiitGftiData.records.slice(0,248)).toEqual(josaaIiitGftiCseData.records);expect(josaaIiitGftiOptions(josaaIiitGftiData.records,'programme')).toHaveLength(5);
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
  for(const change of [(d:typeof josaaIiitGftiCseData)=>{d.records[0].scope='GFTI';},(d:typeof josaaIiitGftiCseData)=>{d.records[0].quota='HS';},(d:typeof josaaIiitGftiCseData)=>{d.sources[0].tableSha256='a'.repeat(64);},(d:typeof josaaIiitGftiCseData)=>{d.records[0].closingRankRaw+='P';},(d:typeof josaaIiitGftiCseData)=>{d.records[0].openingRankList='Category rank';},(d:typeof josaaIiitGftiCseData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(josaaIiitGftiCseData);change(d);expect(()=>parseJosaaIiitGftiRanks(d)).toThrow();}
 });
});

it('pins both exact supplement source types and rejects altered programme, coordinates or rank list',()=>{const prev=josaaIiitGftiCseData.records;expect(parseJosaaIiitGftiSupplement(iiit,gfti,prev)).toHaveLength(320);expect(()=>parseJosaaIiitGftiSupplement(gfti,iiit,prev)).toThrow();for(const change of [(d:typeof iiit)=>{d.records[0].programme='Mechanical Engineering (4 Years, Bachelor of Technology)';},(d:typeof iiit)=>{d.records[0].closingRankRaw+='P';},(d:typeof iiit)=>{d.records[0].sourceTableRow=1;},(d:typeof iiit)=>{d.records[0]=d.records[1];}]){const d=structuredClone(iiit);change(d);expect(()=>parseJosaaIiitGftiSupplement(d,gfti,prev)).toThrow();}});
