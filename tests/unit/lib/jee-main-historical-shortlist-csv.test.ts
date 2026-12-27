import {describe,expect,it} from 'vitest';
import {buildJeeHistoricalShortlistCsv,jeeHistoricalCsvCell} from '@/lib/jee-main-historical-shortlist-csv';
import {JEE_MAIN_ORCR_SOURCE,parseJeeFilters,queryJeeMainRows} from '@/lib/jee-main-round5-ranks';
import {compareExactClosingRank} from '@/lib/source-native-rank-scope';
const programme='Computer Science and Engineering (4 Years, Bachelor of Technology)';
const filters=parseJeeFilters({programme,quota:'AI',seatType:'OPEN',genderPool:'Gender-Neutral'});
const result=queryJeeMainRows(filters);
const rank='30000';
const items=result.rows.map(row=>({row,status:compareExactClosingRank(rank,row.closingRankRaw)}));
const input={items,filters,sourceUrl:JEE_MAIN_ORCR_SOURCE,sourceTotal:result.total,confirmed:true};

describe('Exact JEE Main local historical shortlist CSV',()=>{
    it('serializes only the full exact pool, official coordinates and historical categorical results, never entered rank or private fields',()=>{
        expect(result.total).toBe(19);
        const withUnknown={...input,enteredRank:rank,email:'private@example.invalid',items:items.map(item=>({...item,row:{...item.row,personalRank:rank,secret:'do-not-export'}}))};
        const csv=buildJeeHistoricalShortlistCsv(withUnknown)!;
        expect(csv).toBeTruthy();
        expect(csv.split('\r\n').filter(Boolean)).toHaveLength(20);
        expect(csv.match(/At or better than historical closing rank/g)).toHaveLength(11);
        expect(csv.match(/Beyond historical closing rank/g)).toHaveLength(8);
        expect(csv).toContain('"2026","5","IIIT"');
        expect(csv).toContain('"Official opening rank","Official closing rank"');
        expect(csv).toContain('"Common Rank List"');
        expect(csv).toContain(JEE_MAIN_ORCR_SOURCE);
        expect(csv).toContain('not an eligibility check, seat offer, probability or forecast');
        expect(csv).not.toContain('"'+rank+'"');
        for(const privateText of ['private@example.invalid','do-not-export','enteredRank','personalRank'])expect(csv).not.toContain(privateText);
    });
    it('rejects incomplete, unconfirmed, invalid, duplicate or mixed rows and disallowed source URLs',()=>{
        expect(buildJeeHistoricalShortlistCsv({...input,confirmed:false})).toBeNull();
        expect(buildJeeHistoricalShortlistCsv({...input,items:items.slice(0,11)})).toBeNull();
        expect(buildJeeHistoricalShortlistCsv({...input,sourceTotal:25})).toBeNull();
        expect(buildJeeHistoricalShortlistCsv({...input,sourceUrl:JEE_MAIN_ORCR_SOURCE+'?token=private'})).toBeNull();
        expect(buildJeeHistoricalShortlistCsv({...input,filters:{...filters,quota:'HS'}})).toBeNull();
        expect(buildJeeHistoricalShortlistCsv({...input,items:[items[0],items[0],...items.slice(2)]})).toBeNull();
        expect(buildJeeHistoricalShortlistCsv({...input,items:[{...items[0],status:null},...items.slice(1)]})).toBeNull();
        for(const bad of [
            {quota:'OS' as const},{programme:'Some other programme'},{seatType:'SC'},
            {genderPool:'Female-only (including Supernumerary)' as const},{closingRankList:'Category rank' as const},
            {closingRankRaw:'123garbage'},{openingRankRaw:'0'},{sourceTableRowCount:0},{sourceTableSha256:'fake'},
            {institute:'a\nmalicious-control'},{institute:'a'.repeat(221)},
        ])expect(buildJeeHistoricalShortlistCsv({...input,items:[{...items[0],row:{...items[0].row,...bad}},...items.slice(1)]})).toBeNull();
    });
    it('neutralizes spreadsheet formula prefixes and quotes source punctuation without including extra cells',()=>{
        for(const prefix of ['=','+','-','@','  =','\t=','＝','＋','−','\ufeff=']){
            expect(jeeHistoricalCsvCell(prefix+'SUM(1,2)')).toBe('"\''+prefix+'SUM(1,2)"');
        }
        expect(jeeHistoricalCsvCell('Name, "Campus"')).toBe('"Name, ""Campus"""');
        expect(jeeHistoricalCsvCell(0)).toBe('"0"');
        const row={...items[0].row,institute:'=HYPERLINK("evil")'};
        const csv=buildJeeHistoricalShortlistCsv({...input,items:[{...items[0],row},...items.slice(1)]});
        expect(csv).toContain('"\'=HYPERLINK(""evil"")"');
    });
});
