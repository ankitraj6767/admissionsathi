import { describe,expect,it } from 'vitest';
import original from '../../../data/verified/maharashtra-cap-2026-round1-state-cutoffs.json';
import { capData, DEFAULT_CAP_FILTERS, filterCapRows, capFilterOptions, capSeatLabel, validateCapCutoffs } from '@/lib/maharashtra-cap-cutoffs';

describe('official Maharashtra state CAP evidence',()=>{
 it('67 exact Stage I Round I cells, six choice codes, three institutions, no candidate category',()=>{
  expect(capData.rows).toHaveLength(67);
  expect(new Set(capData.rows.map(r=>r.instituteCode)).size).toBe(3);
  expect(new Set(capData.rows.map(r=>r.choiceCode)).size).toBe(6);
  expect(capData.rows.every(r=>r.quota==='Maharashtra State Level'&&r.academicYear==='2026-27'&&r.capRound===1&&r.stage==='I'&&r.candidateCategory===null)).toBe(true);
  expect(capData.rows.every(r=>r.sourceUrl.endsWith('#page='+r.sourcePdfPage)&&r.meritNumberKind==='Maharashtra State General Merit No.'&&r.percentileKind==='Merit Percentile')).toBe(true);
 });
 it('preserves exact issuer numeric values, decimals and state-only filter',()=>{
  const v=filterCapRows(capData.rows,{...DEFAULT_CAP_FILTERS,institute:'03012',choice:'0301224510'});
  expect(v).toHaveLength(1);expect(v[0].meritNumber).toBe(71);expect(v[0].meritPercentileRaw).toBe('99.9923062');
  const ict=filterCapRows(capData.rows,{...DEFAULT_CAP_FILTERS,choice:'0303650710',seat:'GSEBCS'});
  expect(ict[0].meritPercentileRaw).toBe('98.9968220');
  const coep=filterCapRows(capData.rows,{...DEFAULT_CAP_FILTERS,choice:'1600624210',seat:'TFWS'});
  expect(coep[0].meritNumber).toBe(287);expect(coep[0].seatPool).toBe('Not encoded');
  expect(filterCapRows(capData.rows,{...DEFAULT_CAP_FILTERS,choice:'1600624210',seat:'EWS'})).toEqual([]);
  expect(filterCapRows(capData.rows,DEFAULT_CAP_FILTERS)).toHaveLength(6);
  expect(capFilterOptions(capData.rows).institutes).toHaveLength(3);
  expect(capSeatLabel('LOPENS')).toMatch(/Ladies.*OPEN.*State Level/);
 });
 it('rejects duplicate/mismatched choice, rank scope, malformed percentile and invented pools',()=>{
  const dup=structuredClone(original);dup.rows[1]=dup.rows[0];expect(()=>validateCapCutoffs(dup)).toThrow(/Duplicate/);
  const bad=structuredClone(original);bad.rows[0].sourceUrl='https://example.org/fake.pdf';expect(()=>validateCapCutoffs(bad)).toThrow(/identity/);
  const wrong=structuredClone(original);wrong.rows[0].quota='All India';expect(()=>validateCapCutoffs(wrong)).toThrow();
  const fake=structuredClone(original);fake.rows[0].meritPercentileRaw='100.0000001';expect(()=>validateCapCutoffs(fake)).toThrow();
  const badPool=structuredClone(original);badPool.rows[0].seatPool='Ladies';expect(()=>validateCapCutoffs(badPool)).toThrow(/Seat-code/);
  const noAIR=structuredClone(original);noAIR.rows[0].meritNumberKind='All India Rank';expect(()=>validateCapCutoffs(noAIR)).toThrow();
 });
});
