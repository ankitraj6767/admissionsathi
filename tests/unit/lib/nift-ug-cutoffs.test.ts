import {describe,it,expect} from 'vitest';
import {niftUgData,parseNiftUgCutoffs,filterNiftUgRows,DEFAULT_NIFT_UG_FILTERS,niftUgOptions} from '@/lib/nift-ug-cutoffs';
describe('NIFT UG source evidence',()=>{
    it('preserves all 247 Round 3 pairs across 20 campuses including fractional CMR',()=>{
        expect(niftUgData.records).toHaveLength(247);expect(niftUgOptions(niftUgData.records,'campus')).toHaveLength(20);
        expect(filterNiftUgRows(niftUgData.records,{...DEFAULT_NIFT_UG_FILTERS,campus:'NIFT Bhubaneswar',programme:'Bachelor of Design (Fashion Design)'})).toEqual([{sourceSerial:1245,round:'Round 3',campus:'NIFT Bhubaneswar',programme:'Bachelor of Design (Fashion Design)',quota:'All India Quota',category:'Open',openingRankRaw:'1406.5',closingRankRaw:'1406.5'}]);
    });
    it('rejects changed ranks, quota, programme and source round',()=>{
        for(const change of [
            (d:typeof niftUgData)=>{d.records[0].openingRankRaw='9999.0';},
            (d:typeof niftUgData)=>{d.records[0].quota='Other';},
            (d:typeof niftUgData)=>{d.records[0].programme='Other';},
            (d:typeof niftUgData)=>{d.records[0]=d.records[1];},
            (d:typeof niftUgData)=>{Object.assign(d,{round:'Round 2'});},
        ]){const d=structuredClone(niftUgData);change(d);expect(()=>parseNiftUgCutoffs(d)).toThrow();}
    });
    it('keeps NRI Sponsored programme labels distinct',()=>{
        const f={...DEFAULT_NIFT_UG_FILTERS,campus:'NIFT New Delhi',programme:'Bachelor of Design (Knitwear Design)'};
        expect(filterNiftUgRows(niftUgData.records,f)[0]?.openingRankRaw).toBe('313.0');expect(filterNiftUgRows(niftUgData.records,{...f,programme:f.programme+'-NRI Sponsored'})[0]?.openingRankRaw).toBe('1806.0');
    });
});
