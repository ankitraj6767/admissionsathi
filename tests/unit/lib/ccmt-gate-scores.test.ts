import {describe,it,expect} from 'vitest';
import {ccmtGateData,ccmtGateRound3Data,ccmtGateRound12Data,parseCcmtGateScores,parseCcmtGateRound12,loadCcmtGateRound12} from '@/lib/ccmt-gate-scores';
import {filterCcmtGateRows,DEFAULT_CCMT_GATE_FILTERS,ccmtGateOptions,packCcmtGateRows,unpackCcmtGateRows} from '@/lib/ccmt-gate-filters';
import manifest from '../../../data/verified/ccmt-2026-round1-2-gate-scores.json';
import {CCMT_GATE_ROUND12_CHUNKS} from '@/lib/ccmt-gate-round1-2-chunks';
describe('CCMT official historical score evidence',()=>{
 it('verifies each chunk and the combined digest and rejects missing, reordered or modified chunks',()=>{
  expect(loadCcmtGateRound12(manifest,CCMT_GATE_ROUND12_CHUNKS)).toEqual(ccmtGateRound12Data);
  expect(()=>loadCcmtGateRound12(manifest,CCMT_GATE_ROUND12_CHUNKS.slice(1))).toThrow();
  expect(()=>loadCcmtGateRound12(manifest,[CCMT_GATE_ROUND12_CHUNKS[1],CCMT_GATE_ROUND12_CHUNKS[0],...CCMT_GATE_ROUND12_CHUNKS.slice(2)])).toThrow();
  const firstChunk=structuredClone(ccmtGateRound12Data.records.slice(0,manifest.chunks[0].recordCount));
  expect(firstChunk).toEqual(CCMT_GATE_ROUND12_CHUNKS[0]);
  firstChunk[0].minGateScore+=1;
  const modified=[firstChunk,...CCMT_GATE_ROUND12_CHUNKS.slice(1)];
  expect(()=>loadCcmtGateRound12(manifest,modified)).toThrow();
  const m=structuredClone(manifest);m.chunks[0].sha256='a'.repeat(64);
  expect(()=>loadCcmtGateRound12(m,CCMT_GATE_ROUND12_CHUNKS)).toThrow();
 });
 it('contains every regular 2026 round pair without altering Round 3',()=>{
  expect(ccmtGateData.records).toHaveLength(6648);expect(ccmtGateOptions(ccmtGateData.records,'institute')).toHaveLength(84);
  expect(ccmtGateRound12Data.records).toHaveLength(5373);
  expect(ccmtGateData.records.filter(r=>r.round==='Round 1')).toHaveLength(3177);
  expect(ccmtGateData.records.filter(r=>r.round==='Round 2')).toHaveLength(2196);
  expect(ccmtGateData.records.filter(r=>r.round==='Round 3')).toEqual(ccmtGateRound3Data.records);
  expect(new Set(ccmtGateData.records.map(r=>r.institute+'|'+r.programme)).size).toBe(723);
  const f={...DEFAULT_CCMT_GATE_FILTERS,institute:'National Institute of Technology Patna',programme:'Cyber Security'};
  expect(filterCcmtGateRows(ccmtGateData.records,{...f,round:'Round 1',group:'G1'})[0]).toMatchObject({sourceSerial:1260,maxGateScore:573,minGateScore:532});
  expect(filterCcmtGateRows(ccmtGateData.records,{...f,round:'Round 2'})[0]).toMatchObject({sourceSerial:3857,maxGateScore:526,minGateScore:510});
  expect(filterCcmtGateRows(ccmtGateData.records,{...f,round:'Round 1'})).toEqual([]);
 });
 it('rejects altered supplemental labels, scores, metric, duplicate and special rounds',()=>{
  for(const change of [(d:typeof ccmtGateRound12Data)=>{d.records[0].group='Group 1';},(d:typeof ccmtGateRound12Data)=>{d.records[0].maxGateScore+=1;},(d:typeof ccmtGateRound12Data)=>{Object.assign(d,{metric:'rank'});},(d:typeof ccmtGateRound12Data)=>{Object.assign(d.records[0],{round:'Special Round 1'});},(d:typeof ccmtGateRound12Data)=>{d.records[0]=d.records[1];}]){const d=structuredClone(ccmtGateRound12Data);change(d);expect(()=>parseCcmtGateRound12(d)).toThrow();}
 });
 it('round-trips every exact source row through compact transport',()=>{
  const packed=packCcmtGateRows(ccmtGateData.records);
  expect(unpackCcmtGateRows(packed)).toEqual(ccmtGateData.records);
  expect(JSON.stringify(packed).length).toBeLessThan(210000);
 });
 it('preserves all 1275 regular Round 3 score pairs, across 82 source institutions and campus labels',()=>{
  expect(ccmtGateRound3Data.records).toHaveLength(1275);expect(ccmtGateOptions(ccmtGateRound3Data.records,'institute')).toHaveLength(82);
  expect(new Set(ccmtGateRound3Data.records.map(r=>r.institute+'|'+r.programme)).size).toBe(478);
  const rows=filterCcmtGateRows(ccmtGateData.records,{...DEFAULT_CCMT_GATE_FILTERS,institute:'National Institute of Technology Patna',programme:'Cyber Security'});
  expect(rows).toEqual([{sourceSerial:6104,round:'Round 3',institute:'National Institute of Technology Patna',programme:'Cyber Security',group:'Group 1',category:'OPEN',maxGateScore:508,minGateScore:500}]);
 });
 it('filters exact group and category without combining them',()=>{
  const f={...DEFAULT_CCMT_GATE_FILTERS,group:'Group 4',category:'OPEN-PwD'};
  expect(filterCcmtGateRows(ccmtGateData.records,f)).toEqual([]);
  expect(filterCcmtGateRows(ccmtGateData.records,DEFAULT_CCMT_GATE_FILTERS).every(r=>r.group==='Group 1'&&r.category==='OPEN')).toBe(true);
 });
 it('rejects altered group, score, source metric, duplicate or other rounds',()=>{
  for(const change of [(d:typeof ccmtGateRound3Data)=>{d.records[0].group='G1';},(d:typeof ccmtGateRound3Data)=>{d.records[0].maxGateScore+=1;},(d:typeof ccmtGateRound3Data)=>{Object.assign(d,{metric:'rank'});},(d:typeof ccmtGateRound3Data)=>{Object.assign(d,{round:'Special Round 1'});},(d:typeof ccmtGateRound3Data)=>{d.records[0]=d.records[1];}]){const d=structuredClone(ccmtGateRound3Data);change(d);expect(()=>parseCcmtGateScores(d)).toThrow();}
 });
});
