import {describe,expect,it} from 'vitest';
import {BHU_SOURCE,BHU_COUNTS,BHU_OPTIONS,parseBhuFilters,queryBhuScores,bhuScoresHref} from '@/lib/bhu-cuet-round2-historical-scores';
describe('BHU official portal-confirmed Regular Round-2',()=>{
    it('retains all 3459 supported records and 216 leading-space coordinate differences',()=>{
        expect(BHU_COUNTS).toEqual({rows:3459,units:27,programmes:333,categories:6,portalTotal:18586});
        expect(BHU_SOURCE.csvRows).toBe(3554);expect(BHU_SOURCE.withheldWard).toBe(95);expect(BHU_SOURCE.csvLeadingSpaceRows).toHaveLength(216);
        const first=queryBhuScores(parseBhuFilters({}))!;
        expect(first.rows).toHaveLength(24);expect(first.pageCount).toBe(145);
        expect(first.rows[0]).toEqual({sourceRow:2,unit:'Faculty of Arts',programme:'Bachelor of Arts (Honours) in Geography with Minor in Ancient Indian History Culture & Archaeology',category:'Unreserved',score:'372.0196904'});
        const all=Array.from({length:145},(_,i)=>queryBhuScores(parseBhuFilters({page:String(i+1)}))!.rows).flat();
        expect(all).toHaveLength(3459);expect(new Set(all.map(r=>r.sourceRow)).size).toBe(3459);expect(all.at(-1)?.sourceRow).toBe(3555);
        expect(BHU_OPTIONS.categories).not.toContain('ward');
        expect(BHU_SOURCE.csvLeadingSpaceRows.every(i=>all.some(r=>r.sourceRow===i))).toBe(true);
        expect(BHU_OPTIONS.categories.map(category=>[category,all.filter(r=>r.category===category).length])).toEqual(expect.arrayContaining([['Unreserved',999],['OBC',789],['SC',607],['EWS',531],['ST',380],['PwBD',153]]));
    });
    it('literal exact scope, rejects leading-space CSV alias and Round-1 categories',()=>{
        const programme='Bachelor of Arts (Honours) in Geography with Minor in Ancient Indian History Culture & Archaeology';
        const input={unit:'Faculty of Arts',programme,category:'Unreserved'};
        const filters=parseBhuFilters(input);expect(queryBhuScores(filters)!.total).toBe(1);
        expect(new URL('https://test.invalid'+bhuScoresHref(filters,2)).searchParams.get('programme')).toBe(programme);
        expect(queryBhuScores(parseBhuFilters({...input,programme:' '+programme}))).toBeNull();
        for(const category of ['GENERAL','PWD','ward','WARD','unreserved'])expect(queryBhuScores(parseBhuFilters({category}))).toBeNull();
    });
    it('withholds repeated and malformed filters and bounds oversize valid pages',()=>{
        for(const input of [{unit:['x','y']},{page:'0'},{page:'1e2'},{page:['1']},{page:'12345'}])expect(queryBhuScores(parseBhuFilters(input))).toBeNull();
        expect(queryBhuScores(parseBhuFilters({page:'9999'}))!.rows).toHaveLength(3);
    });
});
