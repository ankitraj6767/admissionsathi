import {describe,it,expect} from 'vitest';
import {hpcetData,parseHpcetCutoffs,filterHpcetRows,DEFAULT_HPCET_FILTERS} from '@/lib/hpcet-cutoffs';
describe('HPTU cutoff source evidence',()=>{
    it('preserves 272 values without inferring a unit',()=>{
        expect(hpcetData.records).toHaveLength(272);expect(hpcetData.institutions).toHaveLength(9);
        const f={...DEFAULT_HPCET_FILTERS,institution:'institution-1',branch:'CSE'};
        expect(filterHpcetRows(hpcetData.records,f)).toEqual([{institutionKey:'institution-1',branch:'CSE',category:'GENERAL',subcategory:'Main',valueRaw:'357',page:1,tableRow:2,tableColumn:3}]);
        expect(filterHpcetRows(hpcetData.records,{...f,categoryColumn:'SC · Main'})[0]?.valueRaw).toBe('292');
    });
    it('rejects changed value or source column, institution, duplicate and unit',()=>{
        for(const change of [
            (d:typeof hpcetData)=>{d.records[0].valueRaw='9999';},
            (d:typeof hpcetData)=>{d.records[0].subcategory='DEF';},
            (d:typeof hpcetData)=>{d.institutions[0].name='Other';},
            (d:typeof hpcetData)=>{d.records[0]=d.records[1];},
            (d:typeof hpcetData)=>{Object.assign(d,{metric:'Marks'});},
        ]){const d=structuredClone(hpcetData);change(d);expect(()=>parseHpcetCutoffs(d)).toThrow();}
    });
    it('does not fill missing cells',()=>expect(filterHpcetRows(hpcetData.records,{...DEFAULT_HPCET_FILTERS,institution:'institution-1',branch:'CE',categoryColumn:'NRI'})).toEqual([]));
});
