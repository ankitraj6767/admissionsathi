import {describe,expect,it} from 'vitest';
import {BHU_SOURCE,BHU_COUNTS,BHU_OPTIONS,parseBhuFilters,queryBhuScores,bhuScoresHref} from '@/lib/bhu-cuet-round3-historical-scores';
describe('BHU official portal-confirmed Regular Round-3',()=>{
    it('retains all 3424 supported rows, 215 leading-space differences and non-data exclusion',()=>{
        expect(BHU_COUNTS).toEqual({rows:3424,units:27,programmes:333,categories:6,portalTotal:18586});
        expect(BHU_SOURCE.csvRows).toBe(3520);expect(BHU_SOURCE.withheldWard).toBe(95);expect(BHU_SOURCE.nonDataRecord).toBe(3521);expect(BHU_SOURCE.csvLeadingSpaceRows).toHaveLength(215);
        const first=queryBhuScores(parseBhuFilters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(143);
        expect(first.rows[0]).toEqual({sourceRow:2,unit:'Arya Mahila PG College',programme:'Bachelor of Arts (Honours) in  Economics with Minor in History',category:'general',score:'271.5079345'});
        const all=Array.from({length:143},(_,i)=>queryBhuScores(parseBhuFilters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(3424);expect(new Set(all.map(r=>r.sourceRow)).size).toBe(3424);expect(all.at(-1)?.sourceRow).toBe(3520);
        expect(BHU_OPTIONS.categories).not.toContain('ward');
        expect(BHU_SOURCE.csvLeadingSpaceRows.every(i=>all.some(r=>r.sourceRow===i))).toBe(true);
        expect(BHU_OPTIONS.categories.map(category=>[category,all.filter(r=>r.category===category).length])).toEqual(expect.arrayContaining([['general',999],['obc',789],['sc',599],['ews',530],['st',362],['pwd',145]]));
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
        expect(queryBhuScores(parseBhuFilters({page:'9999'}))!.rows).toHaveLength(16);
    });
});
