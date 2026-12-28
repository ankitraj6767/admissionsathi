import {describe,expect,it} from 'vitest';
import {BHU_SOURCE,BHU_COUNTS,BHU_OPTIONS,parseBhuFilters,queryBhuScores,bhuScoresHref} from '@/lib/bhu-cuet-spot1-historical-scores';
describe('BHU official portal-confirmed Spot Round 1',()=>{
    it('retains all 1040 supported rows, 60 leading-space differences',()=>{
        expect(BHU_COUNTS).toEqual({rows:1040,units:24,programmes:182,categories:6,portalTotal:18586});
        expect(BHU_SOURCE.csvRows).toBe(1056);expect(BHU_SOURCE.withheldWard).toBe(16);expect(BHU_SOURCE.csvLeadingSpaceRows).toHaveLength(60);
        const first=queryBhuScores(parseBhuFilters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(44);
        expect(first.rows[0]).toEqual({sourceRow:2,unit:'Arya Mahila PG College',programme:'Bachelor of Arts (Honours) in  Economics with Minor in History',category:'general',score:'315.1532078'});
        const all=Array.from({length:44},(_,i)=>queryBhuScores(parseBhuFilters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(1040);expect(new Set(all.map(r=>r.sourceRow)).size).toBe(1040);expect(all.at(-1)?.sourceRow).toBe(1057);
        expect(BHU_OPTIONS.categories).not.toContain('ward');
        expect(BHU_SOURCE.csvLeadingSpaceRows.every(i=>all.some(r=>r.sourceRow===i))).toBe(true);
        expect(BHU_OPTIONS.categories.map(category=>[category,all.filter(r=>r.category===category).length])).toEqual(expect.arrayContaining([['general',227],['obc',312],['sc',194],['ews',184],['st',103],['pwd',20]]));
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
        expect(queryBhuScores(parseBhuFilters({page:'9999'}))!.rows).toHaveLength(8);
    });
});
