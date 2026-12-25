import {describe,it,expect} from 'vitest';
import {ugeacCutoffData,parseUgeacCutoffs,filterUgeacRows,DEFAULT_UGEAC_FILTERS} from '@/lib/ugeac-cutoffs';
describe('UGEAC source evidence',()=>{
    it('preserves 147 pairs including distinct UR/CAT source rank columns',()=>{
        expect(ugeacCutoffData.records).toHaveLength(147);
        const f={...DEFAULT_UGEAC_FILTERS,institution:'BAK' as const,course:'COMPUTER SC. & ENGINEERING'};
        expect(filterUgeacRows(ugeacCutoffData.records,f)).toEqual([{institutionKey:'BAK',course:'COMPUTER SC. & ENGINEERING',seatType:'General',category:'UR',rankColumn:'UR',openingRankRaw:'7',closingRankRaw:'434',page:1}]);
        expect(filterUgeacRows(ugeacCutoffData.records,{...f,category:'SC'})[0]?.rankColumn).toBe('CAT');
    });
    it('rejects mutated ranks, column, duplicate, identity and scope',()=>{
        for(const change of [
            (d:typeof ugeacCutoffData)=>{d.records[0].closingRankRaw='9999';},
            (d:typeof ugeacCutoffData)=>{d.records[0].rankColumn='CAT';},
            (d:typeof ugeacCutoffData)=>{d.institutions[0].name='Other';},
            (d:typeof ugeacCutoffData)=>{d.records[0]=d.records[1];},
            (d:typeof ugeacCutoffData)=>{Object.assign(d,{round:'Second round'});},
        ]){const d=structuredClone(ugeacCutoffData);change(d);expect(()=>parseUgeacCutoffs(d)).toThrow();}
    });
    it('retains blank absence rather than filling unavailable pairs',()=>expect(filterUgeacRows(ugeacCutoffData.records,{...DEFAULT_UGEAC_FILTERS,institution:'MAD',category:'ST',seatType:'Female'})).toEqual([]));
});
