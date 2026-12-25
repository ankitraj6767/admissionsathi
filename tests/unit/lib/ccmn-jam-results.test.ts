import {describe,it,expect} from 'vitest';
import {ccmnJamData,parseCcmnJamResults} from '@/lib/ccmn-jam-results';
import {filterCcmnJamRows,DEFAULT_CCMN_JAM_FILTERS,ccmnJamOptions,packCcmnJamRows,unpackCcmnJamRows} from '@/lib/ccmn-jam-filters';
describe('CCMN official historical closing AIR and marks',()=>{
 it('round-trips every exact source row through compact transport',()=>{
  const packed=packCcmnJamRows(ccmnJamData.records);
  expect(unpackCcmnJamRows(packed)).toEqual(ccmnJamData.records);
  expect(JSON.stringify(packed).length).toBeLessThan(JSON.stringify(ccmnJamData.records).length*0.8);
 });
 it('preserves all 1163 regular round results and exact source round counts',()=>{
  expect(ccmnJamData.records).toHaveLength(1163);expect(ccmnJamOptions(ccmnJamData.records,'institute')).toHaveLength(38);
  expect(ccmnJamOptions(ccmnJamData.records,'jamPaper')).toHaveLength(7);
  expect(ccmnJamData.records.filter(r=>r.round==='Round 1')).toHaveLength(575);
  expect(ccmnJamData.records.filter(r=>r.round==='Round 2')).toHaveLength(409);
  expect(ccmnJamData.records.filter(r=>r.round==='Round 3')).toHaveLength(179);
 });
 it('filters exact round, paper, programme and category, preserving marks decimals',()=>{
  const f={...DEFAULT_CCMN_JAM_FILTERS,round:'Round 1' as const,institute:'National Institute of Technology, Rourkela',programme:'M.Sc. in Physics'};
  expect(filterCcmnJamRows(ccmnJamData.records,f)[0]).toMatchObject({sourceSerial:169,closingAIR:788,closingMarksRaw:'27.67'});
  expect(filterCcmnJamRows(ccmnJamData.records,{...f,round:'Round 2'})[0]).toMatchObject({sourceSerial:807,closingAIR:899,closingMarksRaw:'26.67'});
  expect(filterCcmnJamRows(ccmnJamData.records,{...f,jamPaper:'Chemistry'})).toEqual([]);
 });
 it('rejects changed marks, AIR, JAM paper, round, duplicate or invented metric',()=>{
  for(const change of [(d:typeof ccmnJamData)=>{d.records[0].jamPaper='Other';},(d:typeof ccmnJamData)=>{d.records[0].closingAIR+=1;},(d:typeof ccmnJamData)=>{d.records[0].closingMarksRaw='22.00';},(d:typeof ccmnJamData)=>{Object.assign(d.records[0],{round:'Special Round 1'});},(d:typeof ccmnJamData)=>{d.records[0]=d.records[1];}]){const d=structuredClone(ccmnJamData);change(d);expect(()=>parseCcmnJamResults(d)).toThrow();}
 });
});
