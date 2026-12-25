import {describe,it,expect} from 'vitest';
import {tneaVocationalData,parseTneaVocational,filterTneaVocationalRows,DEFAULT_TNEA_VOCATIONAL_FILTERS} from '@/lib/tnea-vocational-cutoffs';
describe('TNEA historical vocational mark and rank source evidence',()=>{
    it('retains all matched keys and original decimal precision independently',()=>{
        expect(tneaVocationalData.records).toHaveLength(58);
        expect(tneaVocationalData.institutions).toHaveLength(7);
        expect(tneaVocationalData.records.find(r=>r.collegeCode==='1'&&r.branchCode==='BY')).toMatchObject({category:'SCA',rankRaw:'921',markRaw:'139.3333',rankPage:1,markPage:1});
        expect(tneaVocationalData.records.find(r=>r.collegeCode==='1'&&r.branchCode==='MA')).toMatchObject({category:'BC',rankRaw:'274',markRaw:'164',rankPage:1,markPage:2});
    });
    it('filters the exact published category/campus/branch without mixing streams',()=>{
        expect(filterTneaVocationalRows(tneaVocationalData.records,{...DEFAULT_TNEA_VOCATIONAL_FILTERS,college:'1',branch:'CS'})).toEqual([expect.objectContaining({rankRaw:'1',markRaw:'199'})]);
        expect(filterTneaVocationalRows(tneaVocationalData.records,{...DEFAULT_TNEA_VOCATIONAL_FILTERS,college:'4',branch:'CS'})).toEqual([]);
        expect(filterTneaVocationalRows(tneaVocationalData.records,{...DEFAULT_TNEA_VOCATIONAL_FILTERS,college:'4',branch:'CS',category:'BC'})).toEqual([expect.objectContaining({rankRaw:'10',markRaw:'197'})]);
    });
    it('rejects changed rank/mark, phase, category and page identity',()=>{
        for(const p of [{rankRaw:'920'},{markRaw:'139.33'},{markPage:2},{category:'SC'},{collegeCode:'4'}]){
            const copy=structuredClone(tneaVocationalData);Object.assign(copy.records[0],p);expect(()=>parseTneaVocational(copy)).toThrow();
        }
        const copy=structuredClone(tneaVocationalData);Object.assign(copy,{phase:'Round 1'});expect(()=>parseTneaVocational(copy)).toThrow();
    });
});
