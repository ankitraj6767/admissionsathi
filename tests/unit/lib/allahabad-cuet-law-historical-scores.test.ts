import {describe,it,expect} from 'vitest';
import {ALLAHABAD_COUNTS,ALLAHABAD_NOTICES,parseAllahabadFilters,queryAllahabadScores,allahabadHref} from '@/lib/allahabad-cuet-law-historical-scores';
import raw from '../../../data/verified/allahabad-cuet-law-2026.json';
describe('Allahabad historical aggregate law notices',()=>{
    it('retains 45 aggregate rows and no personal identifiers, records source discrepancy',()=>{
        expect(ALLAHABAD_COUNTS).toEqual({notices:12,aggregate:45,nonAggregate:4,digitalCells:185,scanCells:32});
        expect(ALLAHABAD_NOTICES.map(n=>n.count)).toEqual([4,4,5,5,4,3,3,4,5,3,3,2]);
        expect(ALLAHABAD_NOTICES.flatMap(n=>n.excludedCategories)).toEqual(['Employee Ward','SPORTS','PH','PH']);
        expect(JSON.stringify(raw)).not.toMatch(/ALLDU\d/i);
        const result=queryAllahabadScores(parseAllahabadFilters({}))!;
        expect(result.rows).toHaveLength(24);expect(result.total).toBe(45);expect(result.pageCount).toBe(2);
        expect(result.rows[0]).toMatchObject({sourceRow:1,category:'UR',score:'577 & Above',start:'24/07/2026 from 06:00PM',end:'26/07/2026 till 05:00PM'});
        expect(queryAllahabadScores(parseAllahabadFilters({notice:'5th'}))!.rows[0]).toMatchObject({indexOrdinal:'5th',pdfHeading:'4th',date:'10.08.2026',score:'557 to 561.3'});
        expect(queryAllahabadScores(parseAllahabadFilters({notice:'8th',category:'UR'}))!.rows[0].score).toBe('556 to 554.54');
        expect(queryAllahabadScores(parseAllahabadFilters({notice:'10th',category:'UR'}))!.rows[0].start).toBe('18/08/2026 from 15:00 noon');
        expect(queryAllahabadScores(parseAllahabadFilters({notice:'11th',category:'UR'}))!.rows[0].score).toBe('547 to 545');
    });
    it('exact filters, no candidate or unknown category widening, bounded page and source order',()=>{
        for(const input of [{notice:'5'},{notice:['4th','5th']},{category:'PH'},{category:'ur'},{page:'1e2'}])expect(queryAllahabadScores(parseAllahabadFilters(input))).toBeNull();
        const scope=parseAllahabadFilters({notice:'5th',category:'UR'});expect(queryAllahabadScores(scope)!.total).toBe(1);
        expect(allahabadHref(scope,2)).toBe('/allahabad-cuet-law-historical-scores?notice=5th&category=UR&page=2');
        expect(queryAllahabadScores(parseAllahabadFilters({page:'9999'}))!.rows).toHaveLength(21);
    });
});
