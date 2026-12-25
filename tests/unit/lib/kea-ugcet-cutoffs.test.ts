import {describe,it,expect} from 'vitest';
import {keaCutoffData,parseKeaCutoffs,filterKeaRows,DEFAULT_KEA_FILTERS} from '@/lib/kea-ugcet-cutoffs';
describe('KEA source evidence',()=>{
    it('preserves 216 cells, four institutions and exact fractional rank',()=>{
        expect(keaCutoffData.records).toHaveLength(216);expect(keaCutoffData.institutions).toHaveLength(4);
        const rows=filterKeaRows(keaCutoffData.records,{...DEFAULT_KEA_FILTERS,college:'E005',branch:'ELECTRICAL & ELECTRONICS ENGINEERING'});
        expect(rows).toEqual([{collegeCode:'E005',branchName:'ELECTRICAL & ELECTRONICS ENGINEERING',category:'GM',rankRaw:'1126.75',page:2}]);
    });
    it('rejects changed rank, identity, duplicates or seat type',()=>{
        for(const change of [
            (d:typeof keaCutoffData)=>{d.records[0].rankRaw='9999';},
            (d:typeof keaCutoffData)=>{d.institutions[0].name='Other';},
            (d:typeof keaCutoffData)=>{d.records[0]=d.records[1];},
            (d:typeof keaCutoffData)=>{Object.assign(d,{seatType:'Other'});},
        ]){const d=structuredClone(keaCutoffData);change(d);expect(()=>parseKeaCutoffs(d)).toThrow();}
    });
    it('does not fill absent category cells',()=>expect(filterKeaRows(keaCutoffData.records,{category:'GMK',college:'E005',branch:'COMPUTER SCIENCE AND ENGINEERING(DATA SCIENCE)'})).toEqual([]));
});
