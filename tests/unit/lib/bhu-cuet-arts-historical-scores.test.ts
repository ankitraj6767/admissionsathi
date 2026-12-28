import {describe,expect,it} from 'vitest';
import {BHU_ARTS_COUNTS,BHU_ARTS_ROUNDS,BHU_ARTS_SOURCES,parseBhuArtsFilters,queryBhuArtsScores,bhuArtsHref} from '@/lib/bhu-cuet-arts-historical-scores';
describe('BHU three exact arts source rounds',()=>{
    it('preserves three separate cohorts, category counts, exact coordinates and decimals',()=>{
        expect(BHU_ARTS_COUNTS).toEqual({rows:410,portalTotal:18586,rounds:3,withheldWard:6});
        expect(BHU_ARTS_SOURCES.map(s=>[s.round,s.csvRows,s.count,s.withheldWardRows])).toEqual([
            ['BFA - BPA Round 1',201,198,[116,121,128]],['BFA - BPA Round 2',192,189,[112,117,124]],['BPA-BFA MOP-UP Round 1 ',23,23,[]]
        ]);
        const expected=[['340.4964911',198,9],['329.7315791',189,8],['287.231579',23,1]];
        for(const [i,round] of BHU_ARTS_ROUNDS.entries()){
            const result=queryBhuArtsScores(parseBhuArtsFilters({round}))!;
            expect(result.rows[0].score).toBe(expected[i][0]);expect(result.total).toBe(expected[i][1]);expect(result.pageCount).toBe(expected[i][2]);
            const all=Array.from({length:result.pageCount},(_,n)=>queryBhuArtsScores(parseBhuArtsFilters({round,page:String(n+1)}))!.rows).flat();
            expect(all).toHaveLength(result.total);expect(new Set(all.map(r=>r.sourceRow)).size).toBe(result.total);
            expect(all.every(r=>r.category!=='ward'&&!BHU_ARTS_SOURCES[i].withheldWardRows.includes(r.sourceRow))).toBe(true);
        }
        expect(queryBhuArtsScores(parseBhuArtsFilters({}))!.total).toBe(198);
    });
    it('protects exact trailing space, repeated input, per-round filters and no mixed results',()=>{
        for(const r of ['BPA-BFA MOP-UP Round 1',' BFA - BPA Round 1','bfa - bpa round 1','', ['BFA - BPA Round 1','BFA - BPA Round 2']])expect(queryBhuArtsScores(parseBhuArtsFilters({round:r}))).toBeNull();
        const round=BHU_ARTS_ROUNDS[2];
        const filters=parseBhuArtsFilters({round,category:'general'});
        expect(queryBhuArtsScores(filters)!.total).toBe(10);
        expect(queryBhuArtsScores(parseBhuArtsFilters({round,category:'pwd'}))).toBeNull();
        const href=bhuArtsHref(filters,2);
        expect(new URL('https://test.invalid'+href).searchParams.get('round')).toBe(round);
        expect(queryBhuArtsScores(parseBhuArtsFilters({round,page:'1e2'}))).toBeNull();
        expect(queryBhuArtsScores(parseBhuArtsFilters({round,page:'9999'}))!.total).toBe(23);
    });
});
