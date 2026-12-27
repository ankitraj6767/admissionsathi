import {describe,expect,it} from 'vitest';
import {BHU_SOURCE,BHU_COUNTS,BHU_OPTIONS,parseBhuFilters,queryBhuScores,bhuScoresHref} from '@/lib/bhu-cuet-mopup2-historical-scores';
describe('BHU official portal-confirmed UG MOP-UP Round-2',()=>{
    it('retains all 1069 supported rows, 85 leading-space differences',()=>{
        expect(BHU_COUNTS).toEqual({rows:1069,units:26,programmes:228,categories:6,portalTotal:18586});
        expect(BHU_SOURCE.csvRows).toBe(1073);expect(BHU_SOURCE.withheldWard).toBe(4);expect(BHU_SOURCE.csvLeadingSpaceRows).toHaveLength(85);
        const first=queryBhuScores(parseBhuFilters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(45);
        expect(first.rows[0]).toEqual({sourceRow:2,unit:'Arya Mahila PG College',programme:'Bachelor of Arts (Honours) in  Economics with Minor in History',category:'general',score:'289.7196995'});
        const all=Array.from({length:45},(_,i)=>queryBhuScores(parseBhuFilters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(1069);expect(new Set(all.map(r=>r.sourceRow)).size).toBe(1069);expect(all.at(-1)?.sourceRow).toBe(1074);
        expect(BHU_OPTIONS.categories).not.toContain('ward');
        expect(BHU_SOURCE.csvLeadingSpaceRows.every(i=>all.some(r=>r.sourceRow===i))).toBe(true);
        expect(BHU_OPTIONS.categories.map(category=>[category,all.filter(r=>r.category===category).length])).toEqual(expect.arrayContaining([['general',421],['obc',299],['sc',146],['ews',136],['st',54],['pwd',13]]));
    });
    it('literal exact scope without collapsing internal whitespace or borrowing category aliases',()=>{
        const programme='Bachelor of Arts (Honours) in  Economics with Minor in History';
        const input={unit:'Arya Mahila PG College',programme,category:'general'};
        const filters=parseBhuFilters(input);expect(queryBhuScores(filters)!.total).toBe(1);
        expect(new URL('https://test.invalid'+bhuScoresHref(filters,2)).searchParams.get('programme')).toBe(programme);
        expect(queryBhuScores(parseBhuFilters({...input,programme:programme.replace('  ',' ')}))).toBeNull();
        for(const category of ['GENERAL','PWD','PwBD','Unreserved','ward','WARD'])expect(queryBhuScores(parseBhuFilters({category}))).toBeNull();
    });
    it('withholds repeated and malformed filters and bounds oversize valid pages',()=>{
        for(const input of [{unit:['x','y']},{page:'0'},{page:'1e2'},{page:['1']},{page:'12345'}])expect(queryBhuScores(parseBhuFilters(input))).toBeNull();
        expect(queryBhuScores(parseBhuFilters({page:'9999'}))!.rows).toHaveLength(13);
    });
});
