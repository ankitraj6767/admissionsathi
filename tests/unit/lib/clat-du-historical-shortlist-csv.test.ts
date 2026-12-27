import {describe,expect,it} from 'vitest';
import ugManifest from '../../../data/verified/clat-2026-ug-round1-cutoffs.json';
import pgManifest from '../../../data/verified/clat-2026-pg-round1-cutoffs.json';
import {CLAT_CSV_PINS,CLAT_PDF_PREFIX} from '@/lib/clat-historical-csv-pins';
import {buildClatHistoricalShortlistCsv,buildDuHistoricalShortlistCsv} from '@/lib/clat-du-historical-shortlist-csv';
import {historicalCsvCell,boundedHistoricalCsv} from '@/lib/historical-shortlist-csv';
import * as ug from '@/lib/clat-historical-ranks';
import * as pg from '@/lib/clat-pg-historical-ranks';
import {compareClatScopedRank,type ClatComparisonMetric} from '@/lib/clat-rank-comparison';
import {queryDuScores,parseDuFilters,DU_ROUND_ONE_SOURCE} from '@/lib/du-cuet-historical-scores';
import {compareHistoricalScore} from '@/lib/historical-score-comparison';
const general='vertical|General (General)';
const clatInput=(edition:'UG'|'PG',reservation=general,entryId:number|null=null,metric:ClatComparisonMetric='air')=>{
    const source=edition==='UG'?ug:pg;
    const result=source.queryClatRows(source.parseClatFilters({reservation,...(entryId===null?{}:{programme:String(entryId)})}));
    const scope={reservation,entryId};
    return {scope,edition,metric,items:result.rows.map(row=>({row,status:compareClatScopedRank('1000',row,metric,scope,true)})),sourceTotal:result.total,confirmed:true};
};
const duInput=(category='UR')=>{
    const filters=parseDuFilters({programme:'B.Com. (Hons.)',category});
    const result=queryDuScores(filters);
    return {programme:filters.programme,category:filters.category,sourceUrl:DU_ROUND_ONE_SOURCE,sourceTotal:result.total,confirmed:true,
        items:result.rows.map(row=>({row,status:compareHistoricalScore('700',row.score)}))};
};
const rowCount=(csv:string)=>csv.split('\r\n').filter(Boolean).length;
describe('reviewed source pool CSV',()=>{
    it('the exact compact public CLAT pin table matches every manifest list label, source PDF and unique summary page',()=>{
        for(const [edition,data] of [['UG',ugManifest],['PG',pgManifest]] as const){
            const pins:Readonly<Record<number,readonly [string,string,number]>>=CLAT_CSV_PINS[edition];
            expect(Object.keys(pins)).toHaveLength(data.entries.length);
            for(const row of data.entries){
                const pages=new Set(row.cutoffs.map(c=>c.sourcePage));
                expect(pages.size).toBe(1);
                expect(pins[row.id]).toEqual([row.label,row.sourceUrl.slice(CLAT_PDF_PREFIX.length),[...pages][0]]);
                expect(CLAT_PDF_PREFIX+pins[row.id][1]).toBe(row.sourceUrl);
            }
        }
    });
    it.each([['UG',37,23,14],['PG',26,13,13]] as const)('exports all %s AIR source rows and only categorical comparisons', (edition,total,matches,beyond)=>{
        const input=clatInput(edition);
        const extra={...input,personalRank:'not-for-export',email:'private@example.invalid',items:input.items.map(i=>({...i,row:{...i.row,personalRank:'not-for-export'}}))};
        const csv=buildClatHistoricalShortlistCsv(extra)!;
        expect(rowCount(csv)).toBe(total+1);
        expect(csv.match(/At or better than historical cutoff/g)).toHaveLength(matches);
        expect(csv.match(/Beyond historical cutoff/g)).toHaveLength(beyond);
        expect(csv).toContain('Consortium of National Law Universities');
        expect(csv).toContain('All India Rank (AIR)');
        expect(csv).toContain(CLAT_PDF_PREFIX);
        for(const privateText of ['personalRank','not-for-export','private@example.invalid'])expect(csv).not.toContain(privateText);
    });
    it('preserves official CLAT marker and dash/blank abstentions with exact category basis',()=>{
        const women=clatInput('UG','horizontal|Women (W)');
        const csv=buildClatHistoricalShortlistCsv(women)!;
        expect(rowCount(csv)).toBe(18);
        expect(csv.match(/No comparison: issuer marker \*\*/g)).toHaveLength(17);
        expect(csv).toContain('"**","**"');
        const pwd=clatInput('PG','horizontal|Person With Disability (PWD)');
        const p=buildClatHistoricalShortlistCsv(pwd)!;
        expect(rowCount(p)).toBe(25);
        expect(p.match(/No comparison:/g)).toHaveLength(3);
        const category=clatInput('PG',general,1,'categoryRank');
        expect(buildClatHistoricalShortlistCsv(category)).toContain('Exact programme/list category rank');
        expect(buildClatHistoricalShortlistCsv({...category,scope:{...category.scope,entryId:null}})).toBeNull();
    });
    it('rejects unconfirmed, page subsets, duplicate, partial, mixed literal scope, wrong status, unsafe exact URL/entry/page',()=>{
        const input=clatInput('UG');
        expect(buildClatHistoricalShortlistCsv({...input,confirmed:false})).toBeNull();
        expect(buildClatHistoricalShortlistCsv({...input,items:input.items.slice(0,24)})).toBeNull();
        expect(buildClatHistoricalShortlistCsv({...input,sourceTotal:65})).toBeNull();
        const item=input.items[0],replace=(row:typeof item.row)=>({...input,items:[{...item,row},...input.items.slice(1)]});
        expect(buildClatHistoricalShortlistCsv({...input,items:[item,item,...input.items.slice(2)]})).toBeNull();
        expect(buildClatHistoricalShortlistCsv({...input,items:[{...item,status:null},...input.items.slice(1)]})).toBeNull();
        for(const row of [
            {...item.row,sourceUrl:item.row.sourceUrl+'?token=private'},{...item.row,sourceUrl:CLAT_PDF_PREFIX+'UG-other.pdf'},
            {...item.row,sourcePage:999},{...item.row,programme:'=HYPERLINK("evil")'}, {...item.row,entryId:999},
            {...item.row,reservation:'Other category'},{...item.row,air:'0'},{...item.row,categoryRank:'123garbage'},
        ])expect(buildClatHistoricalShortlistCsv(replace(row))).toBeNull();
    });
    it.each([['UR',14,41,0],['OBC-NCL',37,13,5],['SIKH',4,0,51]] as const)('DU %s exports the full 55-row source pool with exact blank cells',(category,matches,beyond,blanks)=>{
        const input=duInput(category);
        const csv=buildDuHistoricalShortlistCsv({...input,items:input.items.map(i=>({...i,row:{...i.row,secret:'not-for-export'}}))})!;
        expect(rowCount(csv)).toBe(56);
        expect(csv.match(/At or above historical score/g)??[]).toHaveLength(matches);
        expect(csv.match(/Below historical score/g)??[]).toHaveLength(beyond);
        expect(csv.match(/No comparison: source cell blank/g)??[]).toHaveLength(blanks);
        expect(csv).toContain(DU_ROUND_ONE_SOURCE);
        expect(csv).toContain('"'+category+'"');
        expect(csv).not.toContain('not-for-export');
    });
    it('DU refuses unknown source/category, unconfirmed partial/duplicate/mixed pool or malformed values and keeps original score strings',()=>{
        const input=duInput(),item=input.items[0],replace=(row:typeof item.row)=>({...input,items:[{...item,row},...input.items.slice(1)]});
        expect(buildDuHistoricalShortlistCsv({...input,confirmed:false})).toBeNull();
        expect(buildDuHistoricalShortlistCsv({...input,items:input.items.slice(0,24)})).toBeNull();
        expect(buildDuHistoricalShortlistCsv({...input,sourceUrl:input.sourceUrl+'?token=private'})).toBeNull();
        expect(buildDuHistoricalShortlistCsv({...input,items:[item,item,...input.items.slice(2)]})).toBeNull();
        for(const row of [{...item.row,college:'x\ncontrol'},{...item.row,category:'ST' as const},{...item.row,sourceEndPage:59},
            {...item.row,score:'=HYPERLINK("evil")'},{...item.row,score:null},{...item.row,programme:'Other'}])
            expect(buildDuHistoricalShortlistCsv(replace(row))).toBeNull();
        expect(historicalCsvCell('-1.2500')).toBe('"\'-1.2500"');
        expect(historicalCsvCell('＝HYPERLINK("evil")')).toBe('"\'＝HYPERLINK(""evil"")"');
        expect(historicalCsvCell('Name, "Campus"')).toBe('"Name, ""Campus"""');
        expect(boundedHistoricalCsv([['x'.repeat(65536)]])).toBeNull();
    });
});
