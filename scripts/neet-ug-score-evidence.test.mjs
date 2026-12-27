import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as sourceModule from '../src/lib/neet-ug-score-evidence.ts';
const { historicalNeetAirEnvelope:bound, NEET_UG_SCORE_EVIDENCE:evidence, NEET_UG_QUALIFYING_EVIDENCE:qualification }=sourceModule.default??sourceModule;
test('source aggregate counts preserved, strict wording translated correctly',()=>{
  assert.deepEqual(evidence.cumulative.map(a=>[a.score,a.count]),[[701,19],[691,138],[650,1492],[600,10160],[500,90780]]);
  assert.equal(evidence.appeared,1999895);assert.equal(evidence.qualified,1121185);
  assert.deepEqual(qualification.map(({year,general,reserved,generalPwbd})=>[year,general,reserved,generalPwbd]),[[2024,162,127,144],[2025,144,113,127],[2026,213,177,194]]);
});
test('exact published thresholds, ties and intermediate marks yield noninterpolated envelopes',()=>{
  assert.deepEqual(bound(600),{lower:1493,upper:10160,strictlyHigherThreshold:650,atLeastThreshold:600});
  assert.deepEqual(bound(599),{lower:10161,upper:90780,strictlyHigherThreshold:600,atLeastThreshold:500});
  assert.deepEqual(bound(649),bound(600));assert.deepEqual(bound(700),{lower:20,upper:138,strictlyHigherThreshold:701,atLeastThreshold:691});
  assert.deepEqual(bound(701),{lower:1,upper:19,strictlyHigherThreshold:null,atLeastThreshold:701});
});
test('reject out of support, fractions, NaN, infinity and invalid input',()=>{
  for(const x of [499,716,720,-1,500.1,NaN,Infinity,'600',null])assert.equal(bound(x),null);
});
test('all supported whole marks have monotonic nonempty envelopes',()=>{
  for(let x=500;x<=715;x++){const b=bound(x);assert.ok(b.lower<=b.upper);assert.ok(b.lower>=1);if(x<715){const next=bound(x+1);assert.ok(next.lower<=b.lower&&next.upper<=b.upper)}}
});
const {historicalNeetAirBand:band,parseNeetUgMarks:parseMarks}=sourceModule.default??sourceModule;
test('all 216 supported whole marks partition into five identical published bands',()=>{
  const expected=[[500,599],[600,649],[650,690],[691,700],[701,715]];
  let count=0;
  for(const [minScore,maxScore] of expected){
    for(let score=minScore;score<=maxScore;score++){
      assert.deepEqual(band(score),{minScore,maxScore});
      assert.deepEqual(bound(score),bound(minScore));
      count++;
    }
  }
  assert.equal(count,216);
  for(const score of [499,716,500.5,NaN,Infinity])assert.equal(band(score),null);
});
test('whole marks parsing rejects invalid and oversized strings rather than numeric prefixes',()=>{
  for(const raw of ['7150','600.5','721','1e2','-500','', '715'+' '.repeat(70)])assert.equal(parseMarks(raw),null);
  assert.equal(parseMarks(' 715 '),715);
  assert.equal(parseMarks('0'),0);
});
