import {describe,it,expect} from 'vitest';
import {josaaNitData,josaaNitCseData,josaaNitOtherData,parseJosaaNitRanks,parseJosaaNitSupplement} from '@/lib/josaa-nit-ranks';
import {filterJosaaNitRows,DEFAULT_JOSAA_NIT_FILTERS,josaaNitOptions,JOSAA_NIT_EXTRA_PROGRAMMES,packJosaaNitRows,unpackJosaaNitRows} from '@/lib/josaa-nit-filters';
describe('Official JoSAA NIT CSE historical source evidence',()=>{
 it('adds 323 exact disjoint ECE/EE/Mechanical pairs, preserving all 250 CSE records',()=>{
  expect(josaaNitData.records).toHaveLength(573);expect(josaaNitOtherData.records).toHaveLength(323);
  expect(josaaNitData.records.slice(0,250)).toEqual(josaaNitCseData.records);
  expect(josaaNitOtherData.records.filter(r=>r.programme===JOSAA_NIT_EXTRA_PROGRAMMES[0])).toHaveLength(228);
  expect(josaaNitOtherData.records.filter(r=>r.programme===JOSAA_NIT_EXTRA_PROGRAMMES[1])).toHaveLength(48);
  expect(josaaNitOtherData.records.filter(r=>r.programme===JOSAA_NIT_EXTRA_PROGRAMMES[2])).toHaveLength(47);
  const f={...DEFAULT_JOSAA_NIT_FILTERS,institute:'National Institute of Technology Patna'};
  expect(filterJosaaNitRows(josaaNitData.records,{...f,programme:JOSAA_NIT_EXTRA_PROGRAMMES[0]})[0]).toMatchObject({sourceTableRow:2867,openingRankRaw:'18868',closingRankRaw:'21828'});
  expect(filterJosaaNitRows(josaaNitData.records,{...f,programme:JOSAA_NIT_EXTRA_PROGRAMMES[1]})[0]).toMatchObject({sourceTableRow:2828,openingRankRaw:'21981',closingRankRaw:'27263'});
  expect(filterJosaaNitRows(josaaNitData.records,{...f,programme:JOSAA_NIT_EXTRA_PROGRAMMES[2]})[0]).toMatchObject({sourceTableRow:2960,openingRankRaw:'30690',closingRankRaw:'37779'});
  expect(filterJosaaNitRows(josaaNitData.records,{...f,programme:JOSAA_NIT_EXTRA_PROGRAMMES[1],institute:'National Institute of Technology, Rourkela'})).toEqual([]);
  expect(unpackJosaaNitRows(packJosaaNitRows(josaaNitData.records))).toEqual(josaaNitData.records);
 });
 it('rejects changed prior CSE row, supplement programme scope, rank, duplicate or source row',()=>{
  const previous=structuredClone(josaaNitCseData.records);previous[0].closingRankRaw='1';
  expect(()=>parseJosaaNitSupplement(josaaNitOtherData,previous)).toThrow(/Previous 250/);
  for(const change of [(d:typeof josaaNitOtherData)=>{d.coverage[0].institutes[0]='Other';},(d:typeof josaaNitOtherData)=>{d.records[0].closingRankRaw='999';},(d:typeof josaaNitOtherData)=>{d.records[0]=d.records[1];},(d:typeof josaaNitOtherData)=>{d.records[0].sourceTableRow=josaaNitCseData.records[0].sourceTableRow;}]){const d=structuredClone(josaaNitOtherData);change(d);expect(()=>parseJosaaNitSupplement(d,josaaNitCseData.records)).toThrow();}
 });
 it('preserves complete selected 250 pairs across 10 exact institution labels, 5 quota codes and 10 seat types',()=>{
  expect(josaaNitCseData.records).toHaveLength(250);expect(josaaNitOptions(josaaNitData.records,'institute')).toHaveLength(10);
  expect(josaaNitOptions(josaaNitData.records,'quota')).toEqual(['GO','HS','JK','LA','OS']);expect(josaaNitOptions(josaaNitData.records,'seatType')).toHaveLength(10);
  expect(unpackJosaaNitRows(packJosaaNitRows(josaaNitData.records))).toEqual(josaaNitData.records);
 });
 it('keeps HS and OS, category and rank lists separate',()=>{
  const f={...DEFAULT_JOSAA_NIT_FILTERS,institute:'National Institute of Technology Patna'};
  expect(filterJosaaNitRows(josaaNitData.records,f)[0]).toMatchObject({sourceTableRow:2773,openingRankRaw:'11488',closingRankRaw:'17282',openingRankList:'Common Rank List'});
  expect(filterJosaaNitRows(josaaNitData.records,{...f,quota:'HS'})[0]).toMatchObject({sourceTableRow:2760,openingRankRaw:'10828',closingRankRaw:'18862'});
  expect(filterJosaaNitRows(josaaNitData.records,{...f,seatType:'OBC-NCL'})[0].openingRankList).toBe('Category rank');
  expect(filterJosaaNitRows(josaaNitData.records,{...f,quota:'JK'})).toEqual([]);
  expect(josaaNitData.records.filter(r=>r.seatType.endsWith(' (PwD)')).every(r=>r.openingRankList==='PwD category rank')).toBe(true);
 });
 it('rejects changed quota, rank, rank list, P suffix fabrication, source row and duplicate',()=>{
  for(const change of [(d:typeof josaaNitCseData)=>{d.records[0].quota='OS';},(d:typeof josaaNitCseData)=>{d.records[0].closingRankRaw+='P';},(d:typeof josaaNitCseData)=>{d.records[0].openingRankList='Category rank';},(d:typeof josaaNitCseData)=>{d.records[0].sourceTableRow=1;},(d:typeof josaaNitCseData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(josaaNitCseData);change(d);expect(()=>parseJosaaNitRanks(d)).toThrow();}
 });
});
