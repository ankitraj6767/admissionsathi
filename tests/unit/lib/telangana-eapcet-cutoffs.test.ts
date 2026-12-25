import {describe,it,expect} from 'vitest';
import {tgCutoffData,tgCutoffCells,parseTgCutoffs,filterTgCutoffs,DEFAULT_TG_FILTERS} from '@/lib/telangana-eapcet-cutoffs';
describe('Telangana published last ranks',()=>{
    it('expands 10 exact aggregate rows to 220 distinct cells and retains source pages',()=>{
        expect(tgCutoffCells).toHaveLength(220);
        expect(new Set(tgCutoffCells.map(r=>r.phase+r.instituteCode+r.branchCode+r.category+r.column)).size).toBe(220);
        expect(tgCutoffCells.find(r=>r.phase==='First Phase'&&r.branchCode==='CSE'&&r.category==='OC'&&r.column==='BOYS')).toMatchObject({lastRank:1221,sourcePage:25});
        expect(tgCutoffCells.find(r=>r.phase==='Second Phase'&&r.branchCode==='FDT'&&r.category==='SC_I'&&r.column==='GIRLS')).toMatchObject({lastRank:139438,sourcePage:24});
    });
    it('filters exact phase, campus and source column, preserving all branch values',()=>{
        expect(filterTgCutoffs(tgCutoffCells,DEFAULT_TG_FILTERS)).toHaveLength(5);
        const rows=filterTgCutoffs(tgCutoffCells,{...DEFAULT_TG_FILTERS,phase:'Second Phase',institute:'OUCE',branch:'CSE',category:'OC',column:'GIRLS'});
        expect(rows).toHaveLength(1);expect(rows[0].lastRank).toBe(2369);
        expect(filterTgCutoffs(tgCutoffCells,{...DEFAULT_TG_FILTERS,institute:'OUCT',branch:'CSE'})).toEqual([]);
    });
    it('rejects column shifts, false campus/source pages, duplicates and invalid ranks',()=>{
        for(const mutation of [
            (d:typeof tgCutoffData)=>d.sourceColumns.reverse(),
            (d:typeof tgCutoffData)=>{d.matrixRows[0].sourcePage=23;},
            (d:typeof tgCutoffData)=>{d.matrixRows[0].instituteCode='OUCT';},
            (d:typeof tgCutoffData)=>{d.matrixRows[0]=d.matrixRows[1];},
            (d:typeof tgCutoffData)=>{d.matrixRows[0].ranks[0]=-1;},
        ]){const copy=structuredClone(tgCutoffData);mutation(copy);expect(()=>parseTgCutoffs(copy)).toThrow();}
    });
});
