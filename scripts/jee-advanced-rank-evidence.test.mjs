import test from 'node:test';
import assert from 'node:assert/strict';
import * as engineModule from '../src/lib/jee-advanced-rank-evidence.ts';
const {JEE_ADVANCED_CRL_COHORTS, SCORE_SUPPORT, CALIBRATION_FACTOR, historicalRankRange, calibratedPlanningRange, evaluateHeldOut, heldOutSupportForScore} = engineModule.default ?? engineModule;
test('six official reported 360-mark editions with monotonically ranked anchors; no source PII',()=>{
 assert.deepEqual(JEE_ADVANCED_CRL_COHORTS.map(y=>y.year),[2021,2022,2023,2024,2025,2026]);
 assert.deepEqual(JEE_ADVANCED_CRL_COHORTS.map(y=>y.rankScorePairs.length),[300,284,261,261,337,302]);
 assert.deepEqual(JEE_ADVANCED_CRL_COHORTS.map(y=>y.rankScorePairs[0]),[[1,348],[1,314],[1,341],[1,355],[1,332],[1,330]]);
 for(const c of JEE_ADVANCED_CRL_COHORTS){
  assert.equal(c.maxMarks,360);assert.match(c.sourceUrl,new RegExp('^https://jeeadv.ac.in/reports/'+c.year+'\\.pdf#page='));
  assert.match(c.pdfSha256,/^[a-f0-9]{64}$/);
  c.rankScorePairs.forEach((pair,index)=>{
   assert.equal(pair.length,2);assert(pair.every(Number.isInteger));
   if(index){const previous=c.rankScorePairs[index-1];assert(pair[0]>previous[0]);assert(pair[1]<=previous[1]);}
  });
 }
});
test('exact-score ties and score gaps use inclusive conditional rank bounds, no extrapolation',()=>{
 const c=JEE_ADVANCED_CRL_COHORTS.find(c=>c.year===2024);
 assert.deepEqual(historicalRankRange(c,355),{lower:1,upper:100});
 assert.deepEqual(historicalRankRange(c,301),{lower:2,upper:100});
 assert.equal(historicalRankRange(c,109),null);
 assert.equal(historicalRankRange(c,356),null);
 assert.equal(historicalRankRange(c,300.5),null);
 for(const c of JEE_ADVANCED_CRL_COHORTS)for(const [rank,score] of c.rankScorePairs){
  const range=historicalRankRange(c,score);
  if(range)assert(rank>=range.lower&&rank<=range.upper);
 }
});
test('frozen pre-2026 training and calibration independently evaluate actual 2026 anchors',()=>{
 assert.deepEqual(SCORE_SUPPORT,{min:110,max:314});
 assert(Math.abs(CALIBRATION_FACTOR-1.7154615384615384)<1e-12);
 const result=evaluateHeldOut();
 assert.deepEqual(result.trainYears,[2021,2022,2023]);assert.deepEqual(result.calibrationYears,[2024,2025]);
 assert.equal(result.calibrationAnchors,382);assert.equal(result.heldOutYear,2026);
 assert.equal(result.testedAnchors,183);assert.equal(result.coveredAnchors,183);assert.equal(result.baselineCoveredAnchors,39);
 assert.equal(result.medianIntervalWidth,12492);
 assert.deepEqual(calibratedPlanningRange(150),{lower:992,upper:9436});
});
test('planning intervals monotonically improve with higher integer marks, fail closed outside observed domain',()=>{
 for(const score of [0,109,315,360,-1,NaN,110.5,Infinity])assert.equal(calibratedPlanningRange(score),null);
 let prev=calibratedPlanningRange(SCORE_SUPPORT.min);
 for(let s=SCORE_SUPPORT.min+1;s<=SCORE_SUPPORT.max;s++){
  const now=calibratedPlanningRange(s);assert(now.lower<=prev.lower);assert(now.upper<=prev.upper);assert(now.lower<=now.upper);prev=now;
 }
});

test('validation coverage includes all reported anchors and exact-score support reconciles to the frozen evaluation',()=>{
 const result=evaluateHeldOut();
 assert.equal(result.calibrationTotalAnchors,598);
 assert.equal(result.calibrationExcludedAnchors,216);
 assert.equal(result.heldOutTotalAnchors,302);
 assert.equal(result.heldOutExcludedAnchors,119);
 const supports=[];
 for(let score=SCORE_SUPPORT.min;score<=SCORE_SUPPORT.max;score++){
  const exact=heldOutSupportForScore(score);
  const cohort=JEE_ADVANCED_CRL_COHORTS.find(c=>c.year===2026);
  const records=cohort.rankScorePairs.filter(([,mark])=>mark===score);
  const range=calibratedPlanningRange(score);
  assert.deepEqual(exact,{year:2026,testedAnchors:records.length,coveredAnchors:records.filter(([rank])=>rank>=range.lower&&rank<=range.upper).length});
  supports.push(exact);
 }
 assert.equal(supports.reduce((sum,s)=>sum+s.testedAnchors,0),result.testedAnchors);
 assert.equal(supports.reduce((sum,s)=>sum+s.coveredAnchors,0),result.coveredAnchors);
 assert.equal(supports.filter(s=>s.testedAnchors>0).length,result.testedDistinctScores);
 assert.deepEqual(heldOutSupportForScore(110),{year:2026,testedAnchors:5,coveredAnchors:5});
 assert.deepEqual(heldOutSupportForScore(176),{year:2026,testedAnchors:0,coveredAnchors:0});
 for(const score of [0,109,315,360,-1,NaN,110.5,Infinity])assert.equal(heldOutSupportForScore(score),null);
});
