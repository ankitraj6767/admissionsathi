import {describe,it,expect} from 'vitest';
import {finalStageArchives,parseFinalStageArchive,calibrateFinalStage,backtestFinalStage,frozenFinalStageCalibration,finalStageCoverage,scopedFinalStage,parseFinalStageScope} from '@/lib/josaa-final-stage-backtest';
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
