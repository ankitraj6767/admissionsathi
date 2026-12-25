import {describe,it,expect} from 'vitest';
import {hstesData,parseHstesCutoffs,filterHstesRows,DEFAULT_HSTES_FILTERS} from '@/lib/hstes-cutoffs';
describe('HSTES source rank pairs',()=>{
    it('preserves 1055 pairs and exact Co No, source decimals and category',()=>{
        expect(hstesData.records).toHaveLength(1055);expect(hstesData.institutions).toHaveLength(4);
        const f={...DEFAULT_HSTES_FILTERS,college:'6' as const,branch:'Computer Engg.'};
        expect(filterHstesRows(hstesData.records,f)).toEqual([{collegeCode:'6',branch:'Computer Engg.',sourceBranchCell:'Computer Engg.',coNo:'1',categoryColumn:'HOGC',minRankRaw:'1209.0',maxRankRaw:'38277.0',tableRow:3,minHeader:'HOGC Min',maxHeader:'HOGC Max'}]);
        const second=filterHstesRows(hstesData.records,{...f,coNo:'2'})[0];expect(second?.sourceBranchCell).toBeNull();expect(second?.maxRankRaw).toBe('45193.0');
    });
    it('rejects changed rank, identity, source branch continuation, duplicate and year',()=>{
        for(const change of [
            (d:typeof hstesData)=>{d.records[0].maxRankRaw='9999.0';},
            (d:typeof hstesData)=>{d.records[0].sourceBranchCell=null;},
            (d:typeof hstesData)=>{d.institutions[0].name='Other';},
            (d:typeof hstesData)=>{d.records[0]=d.records[1];},
            (d:typeof hstesData)=>{Object.assign(d,{year:2026});},
        ]){const d=structuredClone(hstesData);change(d);expect(()=>parseHstesCutoffs(d)).toThrow();}
    });
    it('does not fill missing pair',()=>expect(filterHstesRows(hstesData.records,{...DEFAULT_HSTES_FILTERS,college:'6',branch:'Civil Engg.',categoryColumn:'KM'})).toEqual([]));
});
