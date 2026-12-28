import {describe,it,expect} from 'vitest';
import {DU_SPOT_COUNTS,DU_SPOT_OPTIONS,parseDuSpotFilters,queryDuSpotScores,duSpotHref} from '@/lib/du-cuet-spot-historical-scores';
describe('DU 2026 UG Spot Round official aggregate',()=>{
    it('retains complete row and cell counts, source coordinates and blanks',()=>{
        expect(DU_SPOT_COUNTS).toEqual({rows:1029,colleges:66,programmes:174,numeric:2087,blanks:9232,cells:14406});
        const first=queryDuSpotScores(parseDuSpotFilters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(43);
        expect(first.rows[0]).toEqual({serial:1,sourcePage:1,college:'Acharya Narendra Dev College',programme:'B.Sc. (Hons.) Computer Science',scores:[null,null,null,'340.1865',null,null,null,null,null,null,null]});
        const all=Array.from({length:43},(_,i)=>queryDuSpotScores(parseDuSpotFilters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(1029);expect(all.at(-1)?.sourcePage).toBe(35);expect(all.at(-1)?.serial).toBe(1029);
        expect(all.flatMap(r=>r.scores).filter(x=>x!==null)).toHaveLength(2087);
        expect(all.flatMap(r=>r.scores).filter(x=>x===null)).toHaveLength(9232);
        expect(DU_SPOT_OPTIONS.categories.map((c,i)=>[c,all.filter(r=>r.scores[i]!==null).length])).toEqual([['UR',559],['OBC-NCL',498],['SC',302],['ST',184],['EWS',262],['SIKH',23],['PwBD',43],['KM',7],['SGC',191],['ORPHAN FEMALE',7],['ORPHAN MALE',11]]);
    });
    it('exact listed-score category filter never treats blank as zero',()=>{
        const scope={college:'Acharya Narendra Dev College',programme:'B.Sc. (Hons.) Computer Science',category:'ST'};
        const filters=parseDuSpotFilters(scope);expect(queryDuSpotScores(filters)!.total).toBe(1);
        expect(queryDuSpotScores(parseDuSpotFilters({...scope,category:'UR'}))!.total).toBe(0);
        expect(new URL('https://test.invalid'+duSpotHref(filters,2)).searchParams.get('category')).toBe('ST');
        for(const input of [{category:'OBC'},{category:'PWD'},{college:['x','y']},{page:'1e2'},{page:'0'}])expect(queryDuSpotScores(parseDuSpotFilters(input))).toBeNull();
        expect(queryDuSpotScores(parseDuSpotFilters({page:'9999'}))!.rows).toHaveLength(21);
    });
});
