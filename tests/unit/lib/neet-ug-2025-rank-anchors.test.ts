import {describe,it,expect} from 'vitest';
import {NEET_2025_ANCHOR_EVIDENCE as evidence,historicalNeet2025StrictBounds,parseNeet2025HistoricalMarks} from '@/lib/neet-ug-2025-rank-anchors';
describe('NEET UG 2025 aggregate strict anchor bounds',()=>{
 it('pins all ten selected observations and discrepant band counts without using those counts',()=>{
  expect(evidence.anchors.map(a=>[a.rank,a.marks])).toEqual([[50000,502],[100000,464],[150000,433],[200000,405],[250000,380],[300000,357],[350000,336],[400000,316],[450000,298],[500000,281]]);
  expect(evidence.qualifyingRangeCount-evidence.scoreBandTotal).toBe(47);
  expect(evidence.source).toContain('2025061472.pdf#page=16');
 });
 it('only uses adjacent strict anchors, including all integer scores 282–501',()=>{
  for(let score=282;score<=501;score++){
   const r=historicalNeet2025StrictBounds(score)!;
   expect(r).not.toBeNull();
   expect(r.strictlyHigherMarks.marks).toBeGreaterThan(score);
   expect(r.strictlyLowerMarks.marks).toBeLessThan(score);
   expect(r.lower).toBe(r.strictlyHigherMarks.rank+1);
   expect(r.upper).toBe(r.strictlyLowerMarks.rank-1);
   expect(r.lower).toBeLessThan(r.upper);
   expect(r.strictlyHigherMarks).toEqual(evidence.anchors.filter(a=>a.marks>score).at(-1));
   expect(r.strictlyLowerMarks).toEqual(evidence.anchors.find(a=>a.marks<score));
  }
  expect(historicalNeet2025StrictBounds(500)).toMatchObject({lower:50001,upper:99999,equalMarkAnchor:null});
  expect(historicalNeet2025StrictBounds(282)).toMatchObject({lower:450001,upper:499999,equalMarkAnchor:null});
 });
 it('at every equal-mark anchor abstains from using the matching rank as a bound',()=>{
  for(const [i,a] of evidence.anchors.entries()){
   const r=historicalNeet2025StrictBounds(a.marks);
   if(i===0||i===9){expect(r).toBeNull();continue;}
   expect(r).toMatchObject({lower:evidence.anchors[i-1].rank+1,upper:evidence.anchors[i+1].rank-1,equalMarkAnchor:a});
  }
  expect(historicalNeet2025StrictBounds(464)).toMatchObject({lower:50001,upper:149999});
 });
 it('abstains outside two strict bounds; rejects malformed whole input and repeated query',()=>{
  for(const n of [0,281,502,503,686,720,721,-1,400.1,NaN,Infinity])expect(historicalNeet2025StrictBounds(n)).toBeNull();
  for(const raw of ['5000','4.64e2','464.0','-464','464abc','9999999999999999',['464','500'],null,464,''])expect(parseNeet2025HistoricalMarks(raw)).toEqual({submitted:true,score:null});
  expect(parseNeet2025HistoricalMarks(undefined)).toEqual({submitted:false,score:null});
  expect(parseNeet2025HistoricalMarks('464')).toEqual({submitted:true,score:464});
 });
});
