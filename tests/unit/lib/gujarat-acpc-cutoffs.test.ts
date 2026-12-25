import {describe,it,expect} from 'vitest';
import {gujaratAcpcData,parseGujaratAcpc,filterGujaratCutoffs,DEFAULT_GUJARAT_FILTERS} from '@/lib/gujarat-acpc-cutoffs';
describe('Gujarat ACPC exact historical last ranks',()=>{
    it('retains 72 rows across 6 source institute entries and distinct funding labels',()=>{
        expect(gujaratAcpcData.records).toHaveLength(72);
        expect(gujaratAcpcData.institutions).toHaveLength(6);
        expect(gujaratAcpcData.records.find(r=>r.lastRankRaw==='145.00')).toMatchObject({instituteKey:'DDUGIA',category:'TFWS',instituteType:'Govt / GIA',page:1});
        expect(gujaratAcpcData.records.find(r=>r.lastRankRaw==='319.00')).toMatchObject({instituteKey:'DDUSFI',category:'TFWS',instituteType:'SFI',page:2});
    });
    it('filters the exact published course and category',()=>{
        expect(filterGujaratCutoffs(gujaratAcpcData.records,{...DEFAULT_GUJARAT_FILTERS,institute:'CEPT',category:'ST'})).toEqual([expect.objectContaining({lastRankRaw:'41259.00',page:76})]);
        expect(filterGujaratCutoffs(gujaratAcpcData.records,{...DEFAULT_GUJARAT_FILTERS,category:'TFWS',institute:'DAU',course:'ELECTRONICS ENGINEERING (VLSI DESIGN AND TECHNOLOGY) - TFW'})).toEqual([expect.objectContaining({lastRankRaw:'56.00'})]);
        expect(filterGujaratCutoffs(gujaratAcpcData.records,{...DEFAULT_GUJARAT_FILTERS,institute:'CEPT',category:'SC'})).toEqual([]);
    });
    it('rejects wrong source pages, changed ranks, mixed board, funding type and duplicate rows',()=>{
        for(const p of [{page:3},{lastRankRaw:'23.00'},{board:'JEE MAIN'},{instituteType:'Govt / GIA'},{category:'SC'}]){
            const copy=structuredClone(gujaratAcpcData);Object.assign(copy.records[0],p);expect(()=>parseGujaratAcpc(copy)).toThrow();
        }
    });
});
