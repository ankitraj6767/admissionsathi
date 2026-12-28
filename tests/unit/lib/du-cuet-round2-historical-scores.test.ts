import {describe,it,expect} from 'vitest';
import {DU_ROUND2_COUNTS,DU_ROUND2_OPTIONS,parseDuRound2Filters,queryDuRound2Scores,duRound2Href} from '@/lib/du-cuet-round2-historical-scores';
describe('DU 2026 UG Regular Round II official aggregate',()=>{
    it('retains exact row and cell counts, source continuation, decimals, and blanks',()=>{
        expect(DU_ROUND2_COUNTS).toEqual({rows:1393,colleges:67,programmes:221,numeric:6953,blanks:8370,cells:19502,physicalCells:19516,continuations:1});
        const first=queryDuRound2Scores(parseDuRound2Filters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(59);
        expect(first.rows[0]).toEqual({serial:1,sourcePage:1,college:'Acharya Narendra Dev College',programme:'B.Com. (Hons.)',scores:['690.5296','508.1489','428.4849','356.3864','600.4957',null,null,null,'675.6446',null,null]});
        const all=Array.from({length:59},(_,i)=>queryDuRound2Scores(parseDuRound2Filters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(1393);expect(all.at(-1)?.sourcePage).toBe(48);expect(all.at(-1)?.serial).toBe(1393);
        expect(all.filter(r=>r.serial===54)).toHaveLength(1);
        expect(all[53]).toMatchObject({serial:54,sourcePage:2,continuationPage:3,programme:'B.A. Program (Mathematics + Any other discipline subject from (English/Hindi/Sanskrit/Political Sc./Economics/Mathematics/Comp. App./History))'});
        expect(all.flatMap(r=>r.scores).filter(x=>x!==null)).toHaveLength(6953);expect(all.flatMap(r=>r.scores).filter(x=>x===null)).toHaveLength(8370);
        expect(DU_ROUND2_OPTIONS.categories.map((c,i)=>[c,all.filter(r=>r.scores[i]!==null).length])).toEqual([['UR',1393],['OBC-NCL',1199],['SC',1176],['ST',797],['EWS',1077],['SIKH',62],['PwBD',227],['KM',50],['SGC',934],['ORPHAN FEMALE',20],['ORPHAN MALE',18]]);
    });
    it('exact listed-score category filter never treats blank as zero',()=>{
        const scope={college:'Acharya Narendra Dev College',programme:'B.Com. (Hons.)',category:'UR'};
        const filters=parseDuRound2Filters(scope);expect(queryDuRound2Scores(filters)!.total).toBe(1);
        expect(queryDuRound2Scores(parseDuRound2Filters({...scope,category:'PwBD'}))!.total).toBe(0);
        expect(new URL('https://test.invalid'+duRound2Href(filters,2)).searchParams.get('category')).toBe('UR');
        for(const input of [{category:'OBC'},{category:'PWD'},{college:['x','y']},{page:'1e2'},{page:'0'}])expect(queryDuRound2Scores(parseDuRound2Filters(input))).toBeNull();
        expect(queryDuRound2Scores(parseDuRound2Filters({page:'9999'}))!.rows).toHaveLength(1);
    });
});
