import {describe,it,expect} from 'vitest';
import {ojeeCutoffData,parseOjeeCutoffs,filterOjeeRows,DEFAULT_OJEE_FILTERS} from '@/lib/ojee-cutoffs';
describe('OJEE source evidence',()=>{
    it('preserves 102 pairs and exact filter values',()=>{
        expect(ojeeCutoffData.records).toHaveLength(102);expect(ojeeCutoffData.institutions).toHaveLength(3);
        expect(filterOjeeRows(ojeeCutoffData.records,{...DEFAULT_OJEE_FILTERS,institution:'BPUT',programme:'Computer Science and Engineering'})).toEqual([{institutionKey:'BPUT',programme:'Computer Science and Engineering',category:'General',seatType:'Gender Neutral',openingRankRaw:'75585',closingRankRaw:'286827',quota:'HS',catCode:'OP',specialCategory:'NO',page:1}]);
    });
    it('rejects changed ranks, codes, identity, duplicates and invented round',()=>{
        for(const change of [
            (d:typeof ojeeCutoffData)=>{d.records[0].closingRankRaw='9999';},
            (d:typeof ojeeCutoffData)=>{d.records[0].catCode='SC';},
            (d:typeof ojeeCutoffData)=>{d.institutions[0].name='Other';},
            (d:typeof ojeeCutoffData)=>{d.records[0]=d.records[1];},
            (d:typeof ojeeCutoffData)=>{Object.assign(d,{round:'Final'});},
        ]){const d=structuredClone(ojeeCutoffData);change(d);expect(()=>parseOjeeCutoffs(d)).toThrow();}
    });
    it('keeps TFW and regular programme rows separate',()=>{
        const rows=filterOjeeRows(ojeeCutoffData.records,{...DEFAULT_OJEE_FILTERS,institution:'BPUT',programme:'Computer Science and Engineering - TFW',specialCategory:'TF'});
        expect(rows[0]?.openingRankRaw).toBe('118644');expect(rows[0]?.closingRankRaw).toBe('118644');
        expect(filterOjeeRows(ojeeCutoffData.records,{...DEFAULT_OJEE_FILTERS,specialCategory:'TF',category:'SC'})).toEqual([]);
    });
});
