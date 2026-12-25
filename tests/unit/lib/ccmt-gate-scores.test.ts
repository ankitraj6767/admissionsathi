import {describe,it,expect} from 'vitest';
import {ccmtGateData,parseCcmtGateScores} from '@/lib/ccmt-gate-scores';
import {filterCcmtGateRows,DEFAULT_CCMT_GATE_FILTERS,ccmtGateOptions,packCcmtGateRows,unpackCcmtGateRows} from '@/lib/ccmt-gate-filters';
describe('CCMT official historical score evidence',()=>{
 it('round-trips every exact source row through compact transport',()=>{
  const packed=packCcmtGateRows(ccmtGateData.records);
  expect(unpackCcmtGateRows(packed)).toEqual(ccmtGateData.records);
  expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(ccmtGateData.records).length*0.8);
 });
 it('preserves all 1275 regular Round 3 score pairs, across 82 source institutions and campus labels',()=>{
  expect(ccmtGateData.records).toHaveLength(1275);expect(ccmtGateOptions(ccmtGateData.records,'institute')).toHaveLength(82);
  expect(new Set(ccmtGateData.records.map(r=>r.institute+'|'+r.programme)).size).toBe(478);
  const rows=filterCcmtGateRows(ccmtGateData.records,{...DEFAULT_CCMT_GATE_FILTERS,institute:'National Institute of Technology Patna',programme:'Cyber Security'});
  expect(rows).toEqual([{sourceSerial:6104,round:'Round 3',institute:'National Institute of Technology Patna',programme:'Cyber Security',group:'Group 1',category:'OPEN',maxGateScore:508,minGateScore:500}]);
 });
 it('filters exact group and category without combining them',()=>{
  const f={...DEFAULT_CCMT_GATE_FILTERS,group:'Group 4',category:'OPEN-PwD'};
  expect(filterCcmtGateRows(ccmtGateData.records,f)).toEqual([]);
  expect(filterCcmtGateRows(ccmtGateData.records,DEFAULT_CCMT_GATE_FILTERS).every(r=>r.group==='Group 1'&&r.category==='OPEN')).toBe(true);
 });
 it('rejects altered group, score, source metric, duplicate or other rounds',()=>{
  for(const change of [(d:typeof ccmtGateData)=>{d.records[0].group='G1';},(d:typeof ccmtGateData)=>{d.records[0].maxGateScore+=1;},(d:typeof ccmtGateData)=>{Object.assign(d,{metric:'rank'});},(d:typeof ccmtGateData)=>{Object.assign(d,{round:'Special Round 1'});},(d:typeof ccmtGateData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(ccmtGateData);change(d);expect(()=>parseCcmtGateScores(d)).toThrow();}
 });
});
