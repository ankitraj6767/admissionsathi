import {describe,it,expect} from 'vitest';
import {finalStageArchives,parseFinalStageArchive,calibrateFinalStage,backtestFinalStage,frozenFinalStageCalibration,finalStageCoverage,scopedFinalStage,parseFinalStageScope,buildFinalStageHistories,finalStageHistoryCoverage,scopedFinalStageHistories,finalStageOptions} from '@/lib/josaa-final-stage-backtest';
import raw23 from '../../../data/verified/josaa-2023-round6-final-nit-cse.json';
import {josaaNitCseData} from '@/lib/josaa-nit-ranks';
import type {JosaaNitRow} from '@/lib/josaa-nit-filters';

const [a,b,c]=finalStageArchives;
const scope={quota:'OS',seatType:'OPEN',genderPool:'Gender-Neutral'};
describe('official final regular-stage backtest',()=>{
 it('pins years, literal round numbers, full-table counts, exact cohort and source metadata',()=>{
  expect(finalStageArchives.map(x=>[x.year,x.round,x.sourceTableRowCount,x.records.length])).toEqual([[2023,6,5550,241],[2024,5,6045,249],[2025,6,6256,243]]);
  const mutated=structuredClone(raw23) as typeof a;
  mutated.records[0].closingRankRaw='1';
  expect(()=>parseFinalStageArchive(2023,mutated)).toThrow();
  expect(()=>parseFinalStageArchive(2024,raw23)).toThrow();
 });
 it('freezes only 2023–25 calibration, exact support across both transitions, independent 2026 outcomes',()=>{
  expect(frozenFinalStageCalibration.matched).toEqual([235,237]);
  expect(frozenFinalStageCalibration.totals).toEqual([249,243]);
  expect(frozenFinalStageCalibration.groups.size).toBe(12);
  expect(finalStageCoverage).toEqual({total:250,eligible:112,inside:107,outside:5,abstained:138,missingPrior:17,insufficient:121,ambiguous:0,nonordinary:0});
  const altered=josaaNitCseData.records.map(r=>({...r,closingRankRaw:'99999999'}));
  const ref=JSON.stringify([...frozenFinalStageCalibration.groups]);
  expect(backtestFinalStage(frozenFinalStageCalibration.groups,c.records,altered).filter(r=>r.status==='outside').length).toBeGreaterThan(5);
  expect(JSON.stringify([...frozenFinalStageCalibration.groups])).toBe(ref);
 });
 it('preserves five OS EWS GN failures and large widths; no refitting',()=>{
  const x=scopedFinalStage({...scope,seatType:'EWS'});
  expect(x.coverage).toMatchObject({total:10,eligible:10,inside:5,outside:5,abstained:0});
  expect(x.calibration).toEqual({radius:347,support:[10,10]});
  expect(x.rows.filter(r=>r.status==='outside').map(r=>r.target.institute).sort()).toEqual(['National Institute of Technology Arunachal Pradesh','National Institute of Technology Goa','National Institute of Technology Patna','National Institute of Technology, Silchar','National Institute of Technology, Srinagar'].sort());
  expect(x.medianWidth).toBe(694);
  expect(scopedFinalStage(scope).medianWidth).toBe(8664);
  expect(scopedFinalStage({...scope,quota:'HS'}).medianWidth).toBe(77110);
 });
 it('abstains on insufficient support, malformed and mismatched rank scope, duplicates, preparatory ranks',()=>{
  expect(parseFinalStageScope({quota:['OS','HS']})).toBeNull();
  expect(scopedFinalStage({quota:'JK',seatType:'ST (PwD)',genderPool:'Female-only (including Supernumerary)'}).coverage.eligible).toBe(0);
  const r=c.records.find(v=>v.quota==='OS'&&v.seatType==='OPEN'&&v.genderPool==='Gender-Neutral')!;
  expect(backtestFinalStage(frozenFinalStageCalibration.groups,[r,r],[r])[0].status).toBe('ambiguous scope');
  expect(backtestFinalStage(frozenFinalStageCalibration.groups,[r],[{...r,genderPool:'Female-only (including Supernumerary)'}])[0].status).toBe('missing prior');
  const nonordinary:JosaaNitRow={...r,openingRankRaw:'1P',openingRankList:'Preparatory Rank List'};
  expect(backtestFinalStage(frozenFinalStageCalibration.groups,[r],[nonordinary])[0].status).toBe('nonordinary rank');
  expect(calibrateFinalStage(a.records.filter(x=>x.institute===r.institute),b.records,c.records).groups.size).toBe(0);
 });
});

describe('four-year exact descriptive final-stage history',()=>{
 it('counts retained complete, partial and all prior-only histories without dropping missing 2026 scopes',()=>{
  expect(finalStageHistoryCoverage).toEqual({total:272,complete:223,partial:49,priorOnly:22,currentObserved:250,observedCounts:[0,19,18,12,223]});
  const all=buildFinalStageHistories([a.records,b.records,c.records,josaaNitCseData.records]);
  expect(all.filter(r=>!r.priorOnly).reduce((counts,r)=>{counts[r.observedYears]++;return counts;},[0,0,0,0,0])).toEqual([0,11,9,7,223]);
  expect(all.filter(r=>r.priorOnly)).toHaveLength(22);
  for(const r of all.filter(r=>r.priorOnly)){
   expect(r.years[3]).toEqual({year:2026,round:5,status:'missing source row',closingRank:null,sourceTableRow:null});
   expect(r.observedMin).toBeNull();expect(r.observedMax).toBeNull();
  }
  expect(all.reduce((total,r)=>total+r.observedYears,0)).toBe(983);
  for(const quota of finalStageOptions.quota)for(const seatType of finalStageOptions.seatType)for(const genderPool of finalStageOptions.genderPool){
   const scoped=scopedFinalStageHistories({quota,seatType,genderPool});
   expect(scoped).not.toBeNull();expect(scoped!.rows.length).toBeLessThanOrEqual(10);
  }
 });
 it('retains exact EWS Patna data over actual rounds and restricts observed min-max to all four years',()=>{
  const r=scopedFinalStageHistories({...scope,seatType:'EWS'})!.rows.find(r=>r.identity.institute==='National Institute of Technology Patna')!;
  expect(r.years.map(y=>[y.year,y.round,y.closingRank])).toEqual([[2023,6,2279],[2024,5,2363],[2025,6,2136],[2026,5,2511]]);
  expect(r.years.map(y=>y.sourceTableRow)).toEqual([a,b,c,{records:josaaNitCseData.records}].map(d=>d.records.find(v=>v.institute===r.identity.institute&&v.quota==='OS'&&v.seatType==='EWS'&&v.genderPool==='Gender-Neutral')!.sourceTableRow));
  expect([r.observedMin,r.observedMax]).toEqual([2136,2511]);
  expect(finalStageCoverage.eligible).toBe(112);expect(finalStageCoverage.outside).toBe(5);
 });
 it('does not merge incompatible rank list bases or assign a value to duplicate/nonordinary rows',()=>{
  const r=c.records.find(v=>v.quota==='OS'&&v.seatType==='OPEN'&&v.genderPool==='Gender-Neutral')!;
  const x=buildFinalStageHistories([[r],[r,r],[{...r,openingRankRaw:'1P',openingRankList:'Preparatory Rank List'}],[]])[0]!;
  expect(x.years.map(y=>y.status)).toEqual(['observed','ambiguous scope','nonordinary rank','missing source row']);
  expect(x.observedYears).toBe(1);expect(x.observedMin).toBeNull();
  const y=buildFinalStageHistories([[r],[],[],[{...r,closingRankList:'Category rank'}]]);
  expect(y).toHaveLength(2);expect(y.every(r=>r.observedMin===null)).toBe(true);
 });
});
