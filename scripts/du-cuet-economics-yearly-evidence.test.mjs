import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as evidenceModule from '../src/lib/du-cuet-economics-yearly-evidence.ts';
const {getDuEconomicsYearlyEvidence,pairDuEconomicsObservations,DU_ECONOMICS_PROGRAMME,DU_ECONOMICS_CATEGORY}=evidenceModule.default??evidenceModule;
const data=JSON.parse(readFileSync(new URL('../data/verified/du-cuet-2025-round1-economics-ur.json',import.meta.url),'utf8'));
const current=JSON.parse(readFileSync(new URL('../data/verified/du-cuet-2026-round1-scores.json',import.meta.url),'utf8'));

test('40 complete exact UR Economics observations for each distinct official round-one cycle; source precision and coordinates retained',()=>{
 assert.equal(data.sourcePages,89);
 assert.equal(data.academicCycle,'2025-26');
 assert.equal(data.round,'Round I');
 assert.equal(data.sourceSha256,'3383b283333648d0456b96ee48312782dafca3a0cdda4a32ff4197eaa1cf3249');
 assert.deepEqual(data.scope,{programme:DU_ECONOMICS_PROGRAMME,category:DU_ECONOMICS_CATEGORY});
 assert.equal(data.rows.length,40);
 const result=getDuEconomicsYearlyEvidence();
 assert.deepEqual(result.counts,{prior:40,current:40,paired:40,pairedNumeric:40,priorOnly:0,currentOnly:0});
 for(const pair of result.rows){
  assert.deepEqual(pair.prior,data.rows.find(row=>row.college===pair.college));
  const actual=current.rows.find(raw=>raw[2]===pair.college&&raw[3]===DU_ECONOMICS_PROGRAMME);
  assert.deepEqual(pair.current,{serial:actual[0],sourcePage:actual[1],college:actual[2],programme:actual[3],category:'UR',score:actual[4]});
 }
 const srcc=result.rows.find(r=>r.college==='Shri Ram College of Commerce');
 assert.equal(srcc.prior.score,'908.9028325');assert.equal(srcc.prior.serial,1172);assert.equal(srcc.prior.sourcePage,68);
 assert.equal(srcc.current.score,'897.4357');assert.equal(srcc.current.serial,1078);assert.equal(srcc.current.sourcePage,44);
 assert.deepEqual(Object.keys(srcc).sort(),['college','current','prior']);
});

test('literal identity only: changed label is not inferred, blank evidence not zero, all duplicate or out-of-scope rows rejected',()=>{
 const row=data.rows[0];
 const renamed={...row,college:row.college+' (renamed)',score:null};
 const unresolved=pairDuEconomicsObservations([row],[renamed]);
 assert.deepEqual(unresolved.counts,{prior:1,current:1,paired:0,pairedNumeric:0,priorOnly:1,currentOnly:1});
 const blank=pairDuEconomicsObservations([row],[{...row,score:null}]);
 assert.equal(blank.counts.paired,1);assert.equal(blank.counts.pairedNumeric,0);
 for(const invalid of [
  [{...row,programme:'B.A. (Hons.) Business Economics'}],
  [{...row,category:'OBC'}],
  [{...row,sourcePage:90}],
  [{...row,serial:0}],
  [{...row,score:'123e2'}],
  [row,{...row,serial:row.serial+1}],
  [row,{...row,college:row.college+' 2'}],
 ])assert.throws(()=>pairDuEconomicsObservations(invalid,[row]));
});
