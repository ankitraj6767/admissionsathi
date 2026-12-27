import {describe,it,expect} from 'vitest';
import {mpDteCutoffData,parseMpDteCutoffs,filterMpDteRows,DEFAULT_MP_DTE_FILTERS} from '@/lib/mp-dte-cutoffs';
describe('MP DTE source evidence',()=>{
    it('preserves 103 exact common-merit rank pairs and separate codes',()=>{
        expect(mpDteCutoffData.records).toHaveLength(103);
        expect(mpDteCutoffData.records.find(r=>r.sourceRow===761)).toMatchObject({institutionKey:'JEC',sourceRow:761,branch:'AIAIDS',fw:'Y',openingRankRaw:'86060',closingRankRaw:'86060',eligibleCategory:'OBC/X/M',allottedCategory:'FW/OP',domicile:'Y',totalAllotted:1,page:19});
        const f={...DEFAULT_MP_DTE_FILTERS,institution:'SGSITS' as const,branch:'CSE'};
        expect(filterMpDteRows(mpDteCutoffData.records,f)).toEqual([{institutionKey:'SGSITS',sourceRow:2164,fw:'N',branch:'CSE',nationalPlayer:null,openingRankRaw:'6162',closingRankRaw:'18410',eligibleCategory:'UR/X/M',allottedCategory:'UR/X/OP',domicile:'Y',totalAllotted:4,page:54}]);
        expect(filterMpDteRows(mpDteCutoffData.records,{...f,domicile:'AI'})).toEqual([]);
    });
    it('rejects changed rank or source category, duplicate, identity and round',()=>{
        for(const change of [
            (d:typeof mpDteCutoffData)=>{d.records[0].closingRankRaw='9999';},
            (d:typeof mpDteCutoffData)=>{const row=d.records.find(r=>r.sourceRow===761)!;row.openingRankRaw='80600';row.closingRankRaw='80600';},
            (d:typeof mpDteCutoffData)=>{d.records[0].eligibleCategory='UR/X/M';},
            (d:typeof mpDteCutoffData)=>{d.institutions[0].name='Other';},
            (d:typeof mpDteCutoffData)=>{d.records[0]=d.records[1];},
            (d:typeof mpDteCutoffData)=>{Object.assign(d,{round:'First round'});},
        ]){const d=structuredClone(mpDteCutoffData);change(d);expect(()=>parseMpDteCutoffs(d)).toThrow();}
    });
    it('keeps eligible and allotted categories independently filterable',()=>{
        const rows=filterMpDteRows(mpDteCutoffData.records,{...DEFAULT_MP_DTE_FILTERS,institution:'DAVV',branch:'CSE',eligibleCategory:'OBC/X/M'});
        expect(rows[0]?.sourceRow).toBe(558);expect(rows[0]?.allottedCategory).toBe('UR/X/OP');
    });
});
