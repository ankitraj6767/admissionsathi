import {describe,expect,it} from 'vitest';
import {BHU_SOURCE,BHU_COUNTS,BHU_OPTIONS,parseBhuFilters,queryBhuScores,bhuScoresHref} from '@/lib/bhu-cuet-historical-scores';
describe('BHU official portal-confirmed Regular Round-1',()=>{
    it('retains all 3499 supported records, literal decimals and source-order gaps',()=>{
        expect(BHU_COUNTS).toEqual({rows:3499,units:27,programmes:333,categories:6,portalTotal:18586});
        expect(BHU_SOURCE.csvRows).toBe(3602);expect(BHU_SOURCE.withheldWard).toBe(103);
        const first=queryBhuScores(parseBhuFilters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(146);
        expect(first.rows[0]).toEqual({sourceRow:2,unit:'Mahila Maha Vidyalaya (Maintained by BHU)',programme:'Bachelor of Arts (Honours) in  Economics with Minor in Geography',category:'GENERAL',score:'343.8181717'});
        expect(first.rows.some(r=>r.sourceRow===19)).toBe(false);
        const all=Array.from({length:146},(_,i)=>queryBhuScores(parseBhuFilters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(3499);expect(new Set(all.map(r=>r.sourceRow)).size).toBe(3499);
        expect(BHU_OPTIONS.categories).not.toContain('WARD');
        expect(BHU_OPTIONS.categories.map(category=>[category,all.filter(r=>r.category===category).length])).toEqual(expect.arrayContaining([['GENERAL',1000],['OBC',791],['SC',610],['EWS',531],['ST',392],['PWD',175]]));
    });
    it('filters by literal exact scope without normalizing double spaces and preserves URL scope',()=>{
        const programme='Bachelor of Arts (Honours) in  Economics with Minor in Geography';
        const input={unit:'Mahila Maha Vidyalaya (Maintained by BHU)',programme,category:'GENERAL'};
        const filters=parseBhuFilters(input);expect(queryBhuScores(filters)!.total).toBe(1);
        expect(new URL('https://test.invalid'+bhuScoresHref(filters,2)).searchParams.get('programme')).toBe(programme);
        expect(queryBhuScores(parseBhuFilters({...input,programme:programme.replace('  ',' ')}))).toBeNull();
        expect(queryBhuScores(parseBhuFilters({category:'general'}))).toBeNull();
        expect(queryBhuScores(parseBhuFilters({category:'WARD'}))).toBeNull();
    });
    it('withholds repeated and malformed filters and bounds oversize valid pages',()=>{
        for(const input of [{unit:['x','y']},{page:'0'},{page:'1e2'},{page:['1']},{page:'12345'}])expect(queryBhuScores(parseBhuFilters(input))).toBeNull();
        expect(queryBhuScores(parseBhuFilters({page:'9999'}))!.rows).toHaveLength(19);
    });
});
