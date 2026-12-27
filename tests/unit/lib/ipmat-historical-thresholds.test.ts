import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import data from '../../../data/verified/ipmat-historical-thresholds.json';
import {IPMAT_FACTS_HASH,IPMAT_SUMMARY,getIpmatSource} from '@/lib/ipmat-historical-thresholds';
import {IPMAT_SOURCES,parseIpmatScope,parseIpmatMark,compareIpmatMarks} from '@/lib/ipmat-threshold-scope';
describe('IPMAT official historical aggregate evidence',()=>{
 it('pins complete five sources and all table cells',()=>{
  expect(createHash('sha256').update(JSON.stringify(data)+'\n').digest('hex')).toBe(IPMAT_FACTS_HASH);expect(IPMAT_SUMMARY).toMatchObject({sources:5,tables:23,cells:786,mergedNoncells:5});
  expect(IPMAT_SOURCES.map(id=>getIpmatSource(id)!.tables.length)).toEqual([3,5,5,5,5]);
  expect(getIpmatSource('indore26')?.tables[2].rows.at(-1)).toEqual(['Total','838','',null]);
 });
 it('exact 2026 thresholds, distinct categories and no older comparison',()=>{
  const indore=getIpmatSource('indore26')!;expect(indore.thresholds).toHaveLength(6);const gen=indore.thresholds.find(r=>r.category==='General')!;
  expect(gen.minimum).toEqual([28,27,111]);expect(compareIpmatMarks('indore26',gen,['28','27','111'],true)).toEqual([true,true,true]);expect(compareIpmatMarks('indore26',gen,['27','27','111'],true)).toEqual([false,true,true]);expect(compareIpmatMarks('indore26',gen,['28','27','111'],false)).toBeNull();
  const rohtak=getIpmatSource('rohtak26')!;expect(rohtak.thresholds).toHaveLength(10);const rg=rohtak.thresholds.find(r=>r.category==='General')!;expect(rg.minimum).toEqual([363]);expect(compareIpmatMarks('rohtak26',rg,['363'],true)).toEqual([true]);expect(compareIpmatMarks('rohtak26',rg,['362'],true)).toEqual([false]);expect(compareIpmatMarks('rohtak26',rg,['473'],true)).toBeNull();expect(rohtak.thresholds.find(r=>r.category==='DAP-NC-OBC')?.minimum).toEqual([217]);
  for(const id of ['rohtak23','rohtak24','rohtak25'] as const)expect(getIpmatSource(id)?.thresholds).toEqual([]);
 });
 it('whole score, strict scope and no partial malformed values',()=>{
  expect(parseIpmatScope({})).toBe('indore26');expect(parseIpmatScope({source:'rohtak26'})).toBe('rohtak26');
  for(const q of [{source:'rohtak27'},{source:['indore26','rohtak26']},{source:'indore26',score:'28'}])expect(parseIpmatScope(q)).toBeNull();
  expect(parseIpmatMark('0',472)).toBe(0);expect(parseIpmatMark('472',472)).toBe(472);
  for(const raw of ['','-1','01','3.3','1e2','363x','3630','473'])expect(parseIpmatMark(raw,472)).toBeNull();
 });
});
