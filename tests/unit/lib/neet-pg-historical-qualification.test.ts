import {expect,it} from 'vitest';
import {NEET_PG_2025_POLICIES,NEET_PG_2025_CATEGORIES,parseNeetPg2025Score,compareNeetPg2025Qualification} from '@/lib/neet-pg-historical-qualification';

it('preserves both independent issuer policy dates, exact category thresholds and source context',()=>{
    expect(NEET_PG_2025_POLICIES.map(policy=>[policy.date,NEET_PG_2025_CATEGORIES.map(category=>[policy.thresholds[category.id].percentile,policy.thresholds[category.id].score])])).toEqual([
        ['2025-08-19',[[50,276],[45,255],[40,235]]],
        ['2026-01-13',[[7,103],[5,90],[0,-40]]],
    ]);
    for(const policy of NEET_PG_2025_POLICIES){
        for(const category of NEET_PG_2025_CATEGORIES){
            const minimum=policy.thresholds[category.id].score;
            expect(compareNeetPg2025Qualification(String(minimum),policy.id,category.id)).toMatchObject({meets:true,difference:0,threshold:minimum,source:policy.source});
            expect(compareNeetPg2025Qualification(String(minimum-1),policy.id,category.id)).toMatchObject({meets:false,difference:-1});
        }
    }
});
it('accepts negative 2025 marks, zero and 800; rejects malformed whole inputs and out-of-range values',()=>{
    for(const [raw,score] of [[' -40 ', -40],['-200',-200],['0',0],['800',800]] as const)expect(parseNeetPg2025Score(raw)).toBe(score);
    for(const raw of ['','-201','801','8000','-400','275.5','1e2','NaN','+103','103,0','-','800'+' '.repeat(70)])expect(parseNeetPg2025Score(raw)).toBeNull();
});
it('cannot accidentally use revised 2025 thresholds for a different exam edition or unknown category',()=>{
    for(const policy of ['','2026','2027','third-round-2026'])expect(compareNeetPg2025Qualification('300',policy,'general-ews')).toBeNull();
    for(const category of ['','general','ews-pwbd','reserved-other'])expect(compareNeetPg2025Qualification('300','initial',category)).toBeNull();
    expect(compareNeetPg2025Qualification('8000','initial','general-ews')).toBeNull();
});
