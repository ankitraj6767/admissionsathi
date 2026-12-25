import {describe,it,expect} from 'vitest';
import {niftUgData,niftUgRound3Data,niftUgRound12Data,parseNiftUgRound12,packNiftUgRows,unpackNiftUgRows,parseNiftUgCutoffs,filterNiftUgRows,DEFAULT_NIFT_UG_FILTERS,niftUgOptions} from '@/lib/nift-ug-cutoffs';
describe('NIFT UG source evidence',()=>{
    it('adds all 1163 regular Round 1–2 pairs without changing any of the 247 existing Round 3 records',()=>{
        expect(niftUgData.records).toHaveLength(1410);expect(niftUgRound12Data.records).toHaveLength(1163);
        expect(niftUgData.records.filter(r=>r.round==='Round 1')).toHaveLength(699);expect(niftUgData.records.filter(r=>r.round==='Round 2')).toHaveLength(464);
        expect(niftUgData.records.filter(r=>r.round==='Round 3')).toEqual(niftUgRound3Data.records);
        expect(unpackNiftUgRows(packNiftUgRows(niftUgData.records))).toEqual(niftUgData.records);
        const f={...DEFAULT_NIFT_UG_FILTERS,campus:'NIFT Bhubaneswar',programme:'Bachelor of Design (Fashion Design)'};
        expect(filterNiftUgRows(niftUgData.records,{...f,round:'Round 1'})[0]).toMatchObject({sourceSerial:598,openingRankRaw:'887',closingRankRaw:'1568'});
        expect(filterNiftUgRows(niftUgData.records,{...f,round:'Round 2'})[0]).toMatchObject({sourceSerial:1095,openingRankRaw:'1563',closingRankRaw:'1681'});
        expect(filterNiftUgRows(niftUgData.records,{...f,round:'Round 2',quota:'Odisha Quota'})[0]).toMatchObject({sourceSerial:1098,openingRankRaw:'3325',closingRankRaw:'3667'});
    });
    it('rejects tampered supplemental source serial, exact metric, label, rank or round',()=>{
        for(const change of [(d:typeof niftUgRound12Data)=>{d.records[0].quota='Other';},(d:typeof niftUgRound12Data)=>{d.records[0].openingRankRaw='1';},(d:typeof niftUgRound12Data)=>{Object.assign(d.records[0],{round:'SPOT Round'});},(d:typeof niftUgRound12Data)=>{d.records[0]=d.records[1];},(d:typeof niftUgRound12Data)=>{Object.assign(d,{rankKind:'Other'});}]){const d=structuredClone(niftUgRound12Data);change(d);expect(()=>parseNiftUgRound12(d)).toThrow();}
    });
    it('preserves all 247 Round 3 pairs across 20 campuses including fractional CMR',()=>{
        expect(niftUgRound3Data.records).toHaveLength(247);expect(niftUgOptions(niftUgData.records,'campus')).toHaveLength(20);
        expect(filterNiftUgRows(niftUgData.records,{...DEFAULT_NIFT_UG_FILTERS,campus:'NIFT Bhubaneswar',programme:'Bachelor of Design (Fashion Design)'})).toEqual([{sourceSerial:1245,round:'Round 3',campus:'NIFT Bhubaneswar',programme:'Bachelor of Design (Fashion Design)',quota:'All India Quota',category:'Open',openingRankRaw:'1406.5',closingRankRaw:'1406.5'}]);
    });
    it('rejects changed ranks, quota, programme and source round',()=>{
        for(const change of [
            (d:typeof niftUgRound3Data)=>{d.records[0].openingRankRaw='9999.0';},
            (d:typeof niftUgRound3Data)=>{d.records[0].quota='Other';},
            (d:typeof niftUgRound3Data)=>{d.records[0].programme='Other';},
            (d:typeof niftUgRound3Data)=>{d.records[0]=d.records[1];},
            (d:typeof niftUgRound3Data)=>{Object.assign(d,{round:'Round 2'});},
        ]){const d=structuredClone(niftUgRound3Data);change(d);expect(()=>parseNiftUgCutoffs(d)).toThrow();}
    });
    it('keeps NRI Sponsored programme labels distinct',()=>{
        const f={...DEFAULT_NIFT_UG_FILTERS,campus:'NIFT New Delhi',programme:'Bachelor of Design (Knitwear Design)'};
        expect(filterNiftUgRows(niftUgData.records,f)[0]?.openingRankRaw).toBe('313.0');expect(filterNiftUgRows(niftUgData.records,{...f,programme:f.programme+'-NRI Sponsored'})[0]?.openingRankRaw).toBe('1806.0');
    });
});
