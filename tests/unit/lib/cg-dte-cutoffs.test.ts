import {describe,it,expect} from 'vitest';
import {cgDteData,parseCgDteCutoffs,filterCgDteRows,DEFAULT_CG_DTE_FILTERS} from '@/lib/cg-dte-cutoffs';
describe('Chhattisgarh DTE source evidence',()=>{
    it('preserves 102 pairs and exact filter values',()=>{
        expect(cgDteData.records).toHaveLength(102);expect(cgDteData.institutions).toHaveLength(6);
        expect(filterCgDteRows(cgDteData.records,{...DEFAULT_CG_DTE_FILTERS,institution:'BITD',programme:'Computer Science & Engineering'})).toEqual([{institutionKey:'BITD',programme:'Computer Science & Engineering',quota:'State Quota',allottedCategory:'Open',allottedSubcategory:'NO',allottedGender:'Both',openingRankRaw:'2',closingRankRaw:'22',page:3}]);
    });
    it('rejects changed ranks, codes, identity, duplicates and inferred rank kind',()=>{
        for(const change of [
            (d:typeof cgDteData)=>{d.records[0].closingRankRaw='9999';},
            (d:typeof cgDteData)=>{d.records[0].allottedCategory='SC';},
            (d:typeof cgDteData)=>{d.institutions[0].name='Other';},
            (d:typeof cgDteData)=>{d.records[0]=d.records[1];},
            (d:typeof cgDteData)=>{Object.assign(d,{rankKind:'CG PET rank'});},
        ]){const d=structuredClone(cgDteData);change(d);expect(()=>parseCgDteCutoffs(d)).toThrow();}
    });
    it('keeps EX separate and does not fill absence',()=>{
        const f={...DEFAULT_CG_DTE_FILTERS,institution:'BITR' as const,programme:'Computer Science & Engineering',allottedSubcategory:'EX' as const};
        expect(filterCgDteRows(cgDteData.records,f)[0]?.openingRankRaw).toBe('2242');expect(filterCgDteRows(cgDteData.records,{...f,allottedGender:'Female'})).toEqual([]);
    });
});
