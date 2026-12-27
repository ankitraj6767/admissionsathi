import {expect,it} from 'vitest';
import {MCC_SECOND_STRAY_EVIDENCE as evidence,validateSecondStrayRankEvidence} from '@/lib/mcc-neetug-second-special-stray';

it('holds all reviewed 275 plain allotments in 26 exact MBBS-only aggregate groups',()=>{
    expect(evidence.sourcePages).toBe(16);
    expect(evidence.dataPageRecordCounts.reduce((a,b)=>a+b,0)).toBe(275);
    expect(evidence.remarks).toEqual({plainAllotted:275});
    expect(evidence.rows).toHaveLength(26);
    expect(evidence.rows.filter(row=>row.quota==='All India').reduce((n,row)=>n+row.allotmentCount,0)).toBe(5);
    expect(evidence.rows.filter(row=>row.quota==='Self-Financed Merit Seat').reduce((n,row)=>n+row.allotmentCount,0)).toBe(270);
    expect(evidence.rows.every(row=>row.programme==='MBBS')).toBe(true);
    expect(evidence.rows.filter(row=>row.allotmentCount===1)).toHaveLength(13);
    expect(Math.min(...evidence.rows.map(row=>row.firstRank))).toBe(27298);
    expect(Math.max(...evidence.rows.map(row=>row.lastRank))).toBe(1194877);
    for(const row of evidence.rows){
        expect(Object.keys(row).sort()).toEqual(['quota','institution','programme','allottedCategory','firstRank','lastRank','firstPage','lastPage','allotmentCount'].sort());
        expect(row.firstPage).toBeGreaterThanOrEqual(3);expect(row.lastPage).toBeLessThanOrEqual(16);
    }
});
it('rejects personal fields, duplicate scope, altered counts, changed round or hash, and impossible endpoints',()=>{
    const changes=[{...evidence,round:'MCC final Round 1'},{...evidence,sourceSha256:'0'.repeat(64)},
        {...evidence,dataPageRecordCounts:evidence.dataPageRecordCounts.map((n,i)=>i===0?n+1:n)},
        {...evidence,rows:evidence.rows.map((r,i)=>i===0?{...r,rollNo:'NOT-A-REAL-IDENTIFIER'}:r)},
        {...evidence,rows:evidence.rows.map((r,i)=>i===0?{...r,candidateCategory:'not published'}:r)},
        {...evidence,rows:evidence.rows.map((r,i)=>i===1?evidence.rows[0]:r)},
        {...evidence,rows:evidence.rows.map((r,i)=>i===0?{...r,lastRank:r.firstRank-1}:r)},
        {...evidence,rows:evidence.rows.map((r,i)=>i===0?{...r,allotmentCount:r.allotmentCount+1}:r)}];
    for(const change of changes)expect(()=>validateSecondStrayRankEvidence(change)).toThrow();
});
