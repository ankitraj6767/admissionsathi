import {describe,it,expect} from 'vitest';
import {createHash} from 'node:crypto';
import prior from '../../../data/verified/comedk-2025-engineering-r4-gm.json';
import current from '../../../data/verified/comedk-2026-engineering-cutoffs.json';
import {COMEDK_DRIFT_SUMMARY,COMEDK_PRIOR_FACTS_HASH,COMEDK_CURRENT_FACTS_HASH,getComedkDriftPage} from '@/lib/comedk-gm-historical-drift';
import {DRIFT_COUNTS,DRIFT_STATUSES,DRIFT_PAGE_SIZE,parseDriftScope} from '@/lib/comedk-gm-drift-scope';
describe('COMEDK two-year exact GM drift evidence',()=>{
 it('pins both authentic source manifests and full denominators',()=>{
  const hash=(x:unknown)=>createHash('sha256').update(JSON.stringify(x)+'\n').digest('hex');
  expect(hash(prior)).toBe(COMEDK_PRIOR_FACTS_HASH);expect(hash(current)).toBe(COMEDK_CURRENT_FACTS_HASH);
  expect(COMEDK_DRIFT_SUMMARY).toMatchObject({targets:368,exact:199,abstained:169,priorNumeric:325,priorBlank:10025,priorCells:10350,priorOnly:55,bothNumeric:270,conflictNumeric:71,conflictBlank:15,higher:49,lower:150,same:0,medianSigned:-5780,medianAbsolute:12156,minSigned:-89274,maxSigned:53188});
  expect(COMEDK_DRIFT_SUMMARY.meanAbsolute).toBeCloseTo(15476.2613065,5);
 });
 it('partitions every target uniquely and never calculates changes for missing or conflicting scope',()=>{
  const rows=DRIFT_STATUSES.flatMap(status=>Array.from({length:Math.ceil(DRIFT_COUNTS[status]/DRIFT_PAGE_SIZE)},(_,i)=>getComedkDriftPage({status,page:i+1})).flat());
  expect(rows).toHaveLength(368);expect(new Set(rows.map(r=>r.collegeCode+'|'+r.branchCode)).size).toBe(368);
  for(const r of rows){if(r.status==='exact'){expect(r.prior).not.toBeNull();expect(r.college).toBe(r.priorCollege);expect(r.branch).toBe(r.priorBranch);expect(r.change).toBe(r.current[0]-r.prior![0]);}else expect(r.change).toBeNull();}
  expect(rows.find(r=>r.collegeCode==='E001'&&r.branchCode==='AI')).toMatchObject({status:'exact',prior:[99107,1,2,7],current:[76612,1,2,7],change:-22495});
  expect(rows.find(r=>r.collegeCode==='E003'&&r.branchCode==='AI')).toMatchObject({status:'label-conflict',prior:[74861,1,3,7],current:[102635,1,3,7],change:null});
  expect(rows.find(r=>r.collegeCode==='E050'&&r.branchCode==='AE')).toMatchObject({status:'prior-blank',prior:null,change:null});
  expect(rows.find(r=>r.collegeCode==='E165'&&r.branchCode==='AIF')).toMatchObject({status:'prior-code-absent',priorBranch:null,change:null});
 });
 it('strict bounded scope and malformed query abstention',()=>{
  expect(parseDriftScope({})).toEqual({status:'exact',page:1});expect(parseDriftScope({status:'exact',page:'9'})).toEqual({status:'exact',page:9});
  for(const q of [{status:'exact',page:'10'},{status:'prior-blank',page:'4'},{status:'kkr',page:'1'},{status:'exact',page:['1','2']},{status:'exact',page:'01'},{status:'exact',page:'1',rank:'1'}])expect(parseDriftScope(q)).toBeNull();
 });
});
