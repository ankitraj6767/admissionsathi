import {describe,it,expect} from 'vitest';
import raw from '../../../data/verified/jee-advanced-category-score-anchors.json';
import {allCategoryCohorts,categoryCohorts,categoryModel,categoryScoreSupport,categoryValidation,buildCategoryModel,historicalCategoryRankRange,makeCategoryBrowserEvidence,validateCategoryEvidence,JEE_CATEGORY_RANK_LISTS} from '@/lib/jee-advanced-category-rank-evidence';
import {findScoreRow,parseCategoryMarks,assessCategoryEdition} from '@/lib/jee-advanced-category-rank-client-data';

describe('official separate category rank scopes',()=>{
 it('pins the 27 aggregate tables, 1406 rows and only source-identical repeated rows',()=>{
  expect(allCategoryCohorts).toHaveLength(27);
  expect(allCategoryCohorts.reduce((n,c)=>n+c.rankScorePairs.length,0)).toBe(1406);
  expect(allCategoryCohorts.flatMap(c=>c.duplicateIdenticalRows.map(pair=>[c.year,c.rankList,pair]))).toEqual([[2022,'SC',[4001,30]],[2023,'GEN-EWS',[3501,92]]]);
  expect(categoryCohorts('CRL-PwD').map(c=>[c.year,c.rankScorePairs.length])).toEqual([[2024,3],[2025,3],[2026,4]]);
  const changed=structuredClone(raw) as {years:{rankScorePairs:number[][]}[]};changed.years[0].rankScorePairs[0][1]--;
  expect(()=>validateCategoryEvidence(changed)).toThrow();
 });
 it.each([
  ['GEN-EWS',99,292,76,119,36,63,3,36,2717.5],
  ['OBC-NCL',99,299,134,220,70,121,4,55,4633],
  ['SC',55,243,83,119,48,71,1,40,3023],
  ['ST',55,184,25,42,16,26,1,16,1027.5],
 ] as const)('preserves frozen %s prior calibration and exact heldout denominators',(list,min,max,cal,calTotal,tested,total,unwidened,distinct,median)=>{
  const m=categoryModel(list)!,v=categoryValidation(list)!;
  expect(m.support).toEqual({min,max});expect(m.calibrationAnchors).toBe(cal);expect(m.calibrationTotalAnchors).toBe(calTotal);
  expect(v).toMatchObject({covered:tested,tested,total,excluded:total-tested,unwidenedCovered:unwidened,distinctScores:distinct,medianWidth:median,misses:[]});
  expect(m.reference.map(c=>c.year)).toEqual([2021,2022,2023]);
  expect(categoryScoreSupport(list,min-1)).toBeNull();expect(categoryScoreSupport(list,max+1)).toBeNull();
 });
 it('rejects wrong year/list and sparse CRL-PwD cross-year modeling',()=>{
  expect(categoryModel('CRL-PwD')).toBeNull();expect(categoryValidation('CRL-PwD')).toBeNull();
  expect(buildCategoryModel('SC',categoryCohorts('SC'))).toBeNull();
  expect(buildCategoryModel('SC',categoryCohorts('ST').slice(0,5))).toBeNull();
  expect(buildCategoryModel('SC',categoryCohorts('SC').slice(1))).toBeNull();
 });
 it('strict score equality does not collapse tied rank, and outside table abstains',()=>{
  const c={...categoryCohorts('SC')[0],rankScorePairs:[[1,100],[5,90],[8,90],[10,80]] as [number,number][]};
  expect(historicalCategoryRankRange(c,90)).toEqual({lower:2,upper:9});
  expect(historicalCategoryRankRange(c,100)).toEqual({lower:1,upper:4});
  expect(historicalCategoryRankRange(c,80)).toBeNull();expect(historicalCategoryRankRange(c,101)).toBeNull();
 });
 it('compact browser DTO exactly matches server source evaluator for every mark and list',()=>{
  const dto=makeCategoryBrowserEvidence();
  expect(dto.map(x=>x.rankList)).toEqual(JEE_CATEGORY_RANK_LISTS);
  for(const c of dto)for(let score=0;score<=360;score++){
   const exact=categoryScoreSupport(c.rankList,score),row=findScoreRow(c.calibrated,score);
   expect(row?[row[2],row[3],row[4],row[5]]:null).toEqual(exact?[exact.range.lower,exact.range.upper,exact.tested,exact.covered]:null);
   for(const e of c.editions){
    const original=categoryCohorts(c.rankList).find(x=>x.year===e.year)!;
    const range=historicalCategoryRankRange(original,score),r=findScoreRow(e.ranges,score);
    expect(r?[r[2],r[3]]:null).toEqual(range?[range.lower,range.upper]:null);
   }
  }
  const serialized=JSON.stringify(dto);expect(serialized).not.toContain('rankScorePairs');expect(serialized).not.toContain('pdfSha256');expect(serialized.length).toBeLessThan(100000);
 });
 it('strict whole-number parser rejects malformed or oversized input',()=>{
  expect(parseCategoryMarks('150')).toBe(150);expect(parseCategoryMarks(' 360 ')).toBe(360);expect(parseCategoryMarks('0')).toBe(0);
  for(const s of ['','361','1234','150.0','150a','1e2','-1','150,160','0'.repeat(65)])expect(parseCategoryMarks(s)).toBeNull();
 });
});

describe('exact edition-specific abstention reasons',()=>{
 it('exhaustively classifies all 9747 edition/list/mark cases against the existing strict historical evaluator',()=>{
  const dto=makeCategoryBrowserEvidence(),counts=new Map<string,number>();
  for(const c of dto)for(const edition of c.editions){
   const original=categoryCohorts(c.rankList).find(x=>x.year===edition.year)!;
   expect(edition.lowestSampledMark).toBe(original.rankScorePairs.at(-1)![1]);
   expect(edition.highestSampledMark).toBe(original.rankScorePairs[0][1]);
   for(let score=0;score<=360;score++){
    const result=assessCategoryEdition(edition,score),range=historicalCategoryRankRange(original,score);
    counts.set(result.kind,(counts.get(result.kind)??0)+1);
    expect(result.kind==='bracket'?[result.row[2],result.row[3]]:null).toEqual(range?[range.lower,range.upper]:null);
    if(score<original.minimumAggregate)expect(result.kind).toBe('below-aggregate-minimum');
    else if(score<=original.rankScorePairs.at(-1)![1])expect(result.kind).toBe('no-lower-score-anchor');
    else if(score>original.rankScorePairs[0][1])expect(result.kind).toBe('above-sampled-maximum');
    else expect(result.kind).toBe('bracket');
   }
  }
  expect(Object.fromEntries(counts)).toEqual({'below-aggregate-minimum':1473,'no-lower-score-anchor':32,bracket:6367,'above-sampled-maximum':1875});
  expect([...counts.values()].reduce((sum,n)=>sum+n,0)).toBe(9747);
 });
 it('distinguishes actual CRL-PwD sparse boundary, impossible historical floor, highest mark and invalid input',()=>{
  const e=makeCategoryBrowserEvidence().find(c=>c.rankList==='CRL-PwD')!.editions.find(e=>e.year===2025)!;
  expect([e.minimumAggregate,e.lowestSampledMark,e.highestSampledMark]).toEqual([37,41,260]);
  expect(assessCategoryEdition(e,36).kind).toBe('below-aggregate-minimum');
  for(const score of [37,38,39,40,41])expect(assessCategoryEdition(e,score).kind).toBe('no-lower-score-anchor');
  expect(assessCategoryEdition(e,42).kind).toBe('bracket');
  expect(assessCategoryEdition(e,260).kind).toBe('bracket');
  expect(assessCategoryEdition(e,261).kind).toBe('above-sampled-maximum');
  for(const score of [-1,361,1.1,NaN,Infinity])expect(assessCategoryEdition(e,score).kind).toBe('invalid');
 });
});
