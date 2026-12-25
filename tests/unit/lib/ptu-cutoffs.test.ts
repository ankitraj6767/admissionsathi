import {describe,it,expect} from 'vitest';
import {ptuData,parsePtuCutoffs,filterPtuRows,DEFAULT_PTU_FILTERS} from '@/lib/ptu-cutoffs';
describe('Punjab PTU source evidence',()=>{
    it('preserves 213 numeric Max Rank entries, not Total Seats values',()=>{
        expect(ptuData.records).toHaveLength(213);expect(ptuData.institutions).toHaveLength(32);
        const f={...DEFAULT_PTU_FILTERS,institution:'college-13',programme:'B.Tech. (Computer Science & Engineering)'};
        expect(filterPtuRows(ptuData.records,f)).toEqual([{institutionKey:'college-13',programme:'B.Tech. (Computer Science & Engineering)',category:'General',quota:'Punjab',maxRankRaw:'332',totalSeatsRaw:'58',page:121,row:2}]);
        expect(filterPtuRows(ptuData.records,{...f,quota:'Other'})[0]?.maxRankRaw).toBe('1167');
    });
    it('rejects modified rank or seats, institutional identity, duplicates and rank kind',()=>{
        for(const change of [
            (d:typeof ptuData)=>{d.records[0].maxRankRaw='9999';},
            (d:typeof ptuData)=>{d.records[0].totalSeatsRaw='1';},
            (d:typeof ptuData)=>{d.institutions[0].name='Other';},
            (d:typeof ptuData)=>{d.records[0]=d.records[1];},
            (d:typeof ptuData)=>{Object.assign(d,{rankKind:'JEE Main AIR'});},
        ]){const d=structuredClone(ptuData);change(d);expect(()=>parsePtuCutoffs(d)).toThrow();}
    });
    it('keeps a TFW branch separate',()=>{
        const f={...DEFAULT_PTU_FILTERS,institution:'college-13',programme:'B.Tech. (Computer Science & Engineering) - TFW'};
        expect(filterPtuRows(ptuData.records,f)[0]?.maxRankRaw).toBe('38');
        expect(filterPtuRows(ptuData.records,{...f,quota:'Other'})).toEqual([]);
    });
});
