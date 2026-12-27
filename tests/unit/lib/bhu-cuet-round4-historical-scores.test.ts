import {describe,expect,it} from 'vitest';
import {BHU_SOURCE,BHU_COUNTS,BHU_OPTIONS,parseBhuFilters,queryBhuScores,bhuScoresHref} from '@/lib/bhu-cuet-round4-historical-scores';
describe('BHU official portal-confirmed Regular Round-4',()=>{
    it('retains all 3407 supported rows, 214 leading-space differences',()=>{
        expect(BHU_COUNTS).toEqual({rows:3407,units:27,programmes:333,categories:6,portalTotal:18586});
        expect(BHU_SOURCE.csvRows).toBe(3502);expect(BHU_SOURCE.withheldWard).toBe(95);expect(BHU_SOURCE.csvLeadingSpaceRows).toHaveLength(214);
        const first=queryBhuScores(parseBhuFilters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(142);
        expect(first.rows[0]).toEqual({sourceRow:2,unit:'Arya Mahila PG College',programme:'Bachelor of Arts (Honours) in  Economics with Minor in History',category:'general',score:'265.9155665'});
        const all=Array.from({length:142},(_,i)=>queryBhuScores(parseBhuFilters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(3407);expect(new Set(all.map(r=>r.sourceRow)).size).toBe(3407);expect(all.at(-1)?.sourceRow).toBe(3503);
        expect(BHU_OPTIONS.categories).not.toContain('ward');
        expect(BHU_SOURCE.csvLeadingSpaceRows.every(i=>all.some(r=>r.sourceRow===i))).toBe(true);
        expect(BHU_OPTIONS.categories.map(category=>[category,all.filter(r=>r.category===category).length])).toEqual(expect.arrayContaining([['general',999],['obc',789],['sc',593],['ews',530],['st',351],['pwd',145]]));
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
        expect(queryBhuScores(parseBhuFilters({page:'9999'}))!.rows).toHaveLength(23);
    });
});
