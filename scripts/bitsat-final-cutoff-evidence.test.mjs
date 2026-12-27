import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as library from '../src/lib/bitsat-final-cutoff-evidence.ts';
import * as comparison from '../src/lib/bitsat-final-cutoff-comparison.ts';
const {getBitsatFinalCutoffEvidence,pairBitsatFinalCutoffs}=library.default??library;
const {bitsatScoreDraft,bitsatHistoricalThreshold}=comparison.default??comparison;
const data=JSON.parse(readFileSync(new URL('../data/verified/bitsat-2025-26-final-cutoffs.json',import.meta.url),'utf8'));

test('exact final source coverage, physical year/campus tables, 390 scale and literal two-cycle identities',()=>{
 const result=getBitsatFinalCutoffEvidence();
 assert.deepEqual(result.counts,{prior:48,current:50,paired:48,priorOnly:0,currentOnly:2});
 assert.equal(result.pairs.length,50);
 for(const pair of result.pairs){
  for(const observation of [pair.prior,pair.current]){
   if(!observation)continue;
   assert.equal(observation.campus,pair.campus);
   assert.equal(observation.programme,pair.programme);
   assert.equal(observation.maxMarks,390);
   assert.deepEqual(observation,data.rows.find(row=>row.cycle===observation.cycle&&row.table===observation.table&&row.row===observation.row));
  }
 }
 assert.deepEqual(result.pairs.filter(row=>!row.prior).map(row=>[row.campus,row.programme]),[
  ['Pilani','B.E. Pharmaceutical Engg.'],['Hyderabad','B.E. Pharmaceutical Engg.'],
 ]);
 for(const [campus,prior,current] of [['Pilani',304,308],['K K Birla Goa',274,274],['Hyderabad',270,272]]){
  const pair=result.pairs.find(row=>row.campus===campus&&row.programme==='B.E. Computer Science');
  assert.equal(pair.prior.score,prior);assert.equal(pair.current.score,current);
 }
});

test('exact pair scope is never fuzzy-joined and duplicate or malformed data is rejected',()=>{
 const row=data.rows[0];
 const changed={...row,cycle:'2026-2027',programme:row.programme+' (other)'};
 assert.deepEqual(pairBitsatFinalCutoffs([row,changed]).counts,{prior:1,current:1,paired:0,priorOnly:1,currentOnly:1});
 for(const invalid of [{...row,cycle:'2024-2025'},{...row,campus:'GOA'},{...row,score:391},{...row,maxMarks:450},{...row,table:2},{...row,row:0}]){
  assert.throws(()=>pairBitsatFinalCutoffs([invalid]));
 }
 assert.throws(()=>pairBitsatFinalCutoffs([row,row]));
 assert.throws(()=>pairBitsatFinalCutoffs([row,{...row,row:row.row+1}]));
});

test('strict exact source-cycle numeric thresholds distinguish boundary equality, no source and incompatible scale',()=>{
 const pair=getBitsatFinalCutoffEvidence().pairs.find(row=>row.campus==='Pilani'&&row.programme==='B.E. Computer Science');
 for(const raw of ['391','3901','300.0','1e2','-1','300x','0300','', '390'+'0'.repeat(65)])assert.equal(bitsatScoreDraft(raw),null);
 assert.equal(bitsatScoreDraft('390'),390);
 assert.equal(bitsatHistoricalThreshold('308',pair.current,'2026-2027'),'at-cutoff');
 assert.equal(bitsatHistoricalThreshold('309',pair.current,'2026-2027'),'above');
 assert.equal(bitsatHistoricalThreshold('307',pair.current,'2026-2027'),'below');
 assert.equal(bitsatHistoricalThreshold('305',pair.prior,'2025-2026'),'above');
 assert.equal(bitsatHistoricalThreshold('305',pair.prior,'2026-2027'),'not-comparable');
 assert.equal(bitsatHistoricalThreshold('305',null,'2025-2026'),'not-comparable');
});
