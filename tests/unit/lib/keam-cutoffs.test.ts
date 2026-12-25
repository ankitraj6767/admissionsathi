import {describe,it,expect} from 'vitest';
import {keamCutoffData,parseKeamCutoffs,filterKeamRows,DEFAULT_KEAM_FILTERS} from '@/lib/keam-cutoffs';
describe('CEE KEAM source evidence',()=>{
    it('preserves 286 cells, 12 institutions and exact rank',()=>{
        expect(keamCutoffData.records).toHaveLength(286);expect(keamCutoffData.institutions).toHaveLength(12);
        expect(filterKeamRows(keamCutoffData.records,{...DEFAULT_KEAM_FILTERS,college:'TVE',branch:'Computer Science and Engineering'})).toEqual([{collegeCode:'TVE',branchName:'Computer Science and Engineering',category:'SM',rankRaw:'584',page:11}]);
    });
    it('rejects changed rank or college type, duplicate or phase',()=>{
        for(const change of [
            (d:typeof keamCutoffData)=>{d.records[0].rankRaw='9999';},
            (d:typeof keamCutoffData)=>{d.institutions[0].type='S';},
            (d:typeof keamCutoffData)=>{d.records[0]=d.records[1];},
            (d:typeof keamCutoffData)=>{Object.assign(d,{phase:'Other'});},
        ]){const d=structuredClone(keamCutoffData);change(d);expect(()=>parseKeamCutoffs(d)).toThrow();}
    });
    it('does not fill absent category cells',()=>expect(filterKeamRows(keamCutoffData.records,{category:'EW',college:'MAC',branch:'Computer Science and Engineering'})).toEqual([]));
});
